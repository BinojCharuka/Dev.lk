export interface ValidatedFileResult {
  valid: boolean;
  reason?: string;
  resourceType?: "IMAGE" | "VIDEO";
  detectedMime?: string;
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

const BLOCKED_EXTENSIONS = new Set([
  "svg",
  "html",
  "htm",
  "js",
  "mjs",
  "cjs",
  "ts",
  "php",
  "exe",
  "bat",
  "sh",
  "cmd",
  "dll",
  "msi",
  "jsp",
  "asp",
  "aspx",
]);

export function validateDeclaredFile(params: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  maxBytes?: number;
}): ValidatedFileResult {
  const maxBytes = params.maxBytes ?? 50 * 1024 * 1024;
  if (params.sizeBytes <= 0) {
    return { valid: false, reason: "File cannot be empty." };
  }
  if (params.sizeBytes > maxBytes) {
    return {
      valid: false,
      reason: `File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }

  const ext = params.filename.split(".").pop()?.toLowerCase() ?? "";
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      reason: `File extension .${ext} is blocked for security reasons.`,
    };
  }

  const mime = params.mimeType.toLowerCase().trim();
  if (ALLOWED_IMAGE_MIMES.has(mime)) {
    return { valid: true, resourceType: "IMAGE", detectedMime: mime };
  }
  if (ALLOWED_VIDEO_MIMES.has(mime)) {
    return { valid: true, resourceType: "VIDEO", detectedMime: mime };
  }

  return {
    valid: false,
    reason: `Unsupported media type: ${mime}. Allowed: JPEG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV.`,
  };
}

export function verifyFileMagicBytes(
  buffer: Buffer,
  declaredMime: string
): ValidatedFileResult {
  if (buffer.length < 12) {
    return { valid: false, reason: "File header is too small to verify." };
  }

  const mime = declaredMime.toLowerCase().trim();

  // JPEG: FF D8 FF
  if (mime === "image/jpeg") {
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { valid: true, resourceType: "IMAGE", detectedMime: "image/jpeg" };
    }
    return { valid: false, reason: "File signature does not match JPEG." };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mime === "image/png") {
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { valid: true, resourceType: "IMAGE", detectedMime: "image/png" };
    }
    return { valid: false, reason: "File signature does not match PNG." };
  }

  // GIF: GIF87a or GIF89a
  if (mime === "image/gif") {
    const header = buffer.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") {
      return { valid: true, resourceType: "IMAGE", detectedMime: "image/gif" };
    }
    return { valid: false, reason: "File signature does not match GIF." };
  }

  // WEBP: RIFF....WEBP
  if (mime === "image/webp") {
    const riff = buffer.subarray(0, 4).toString("ascii");
    const webp = buffer.subarray(8, 12).toString("ascii");
    if (riff === "RIFF" && webp === "WEBP") {
      return { valid: true, resourceType: "IMAGE", detectedMime: "image/webp" };
    }
    return { valid: false, reason: "File signature does not match WebP." };
  }

  // AVIF / MP4 / QuickTime MOV: ISO Base Media File Format (`ftyp` at offset 4)
  if (
    mime === "image/avif" ||
    mime === "video/mp4" ||
    mime === "video/quicktime"
  ) {
    const ftyp = buffer.subarray(4, 8).toString("ascii");
    if (ftyp === "ftyp") {
      return {
        valid: true,
        resourceType: mime === "image/avif" ? "IMAGE" : "VIDEO",
        detectedMime: mime,
      };
    }
    return { valid: false, reason: `File signature does not match ${mime}.` };
  }

  // WebM: EBML header 1A 45 DF A3
  if (mime === "video/webm") {
    if (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    ) {
      return { valid: true, resourceType: "VIDEO", detectedMime: "video/webm" };
    }
    return { valid: false, reason: "File signature does not match WebM." };
  }

  return { valid: false, reason: `Unsupported MIME type: ${mime}` };
}
