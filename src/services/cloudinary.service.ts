import { v2 as cloudinary, UploadApiResponse } from "cloudinary";

export interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function getEnvCloudinaryCredentials(): CloudinaryCredentials {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary credentials are not configured."
    );
  }
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME!,
    apiKey: process.env.CLOUDINARY_API_KEY!,
    apiSecret: process.env.CLOUDINARY_API_SECRET!,
  };
}

function getConfiguredCloudinary(creds?: CloudinaryCredentials) {
  const resolved = creds ?? getEnvCloudinaryCredentials();
  cloudinary.config({
    cloud_name: resolved.cloudName,
    api_key: resolved.apiKey,
    api_secret: resolved.apiSecret,
    secure: true,
  });
  return { client: cloudinary, creds: resolved };
}

function extractCloudinaryError(err: unknown, fallback: string): string {
  if (
    typeof err === "object" &&
    err !== null &&
    "error" in err &&
    typeof (err as { error?: { message?: string } }).error?.message === "string"
  ) {
    return (err as { error: { message: string } }).error.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function getRootCloudinaryFolder(): string {
  return (process.env.CLOUDINARY_ROOT_FOLDER || "imagehub").replace(
    /^\/+|\/+$/g,
    ""
  );
}

export async function validateCloudinaryCredentials(
  creds: CloudinaryCredentials
): Promise<{ valid: boolean; plan?: string; error?: string }> {
  try {
    const { client } = getConfiguredCloudinary(creds);
    await client.api.ping();
    let plan: string | undefined;
    try {
      const usage = (await client.api.usage()) as { plan?: string };
      plan = usage.plan;
    } catch {
      // Usage endpoint may be restricted on some keys; ping succeeded
    }
    return { valid: true, plan };
  } catch (err) {
    return {
      valid: false,
      error: extractCloudinaryError(err, "Invalid Cloudinary credentials."),
    };
  }
}

export async function createCloudinaryProjectFolder(
  folderPath: string,
  credentials?: CloudinaryCredentials
): Promise<void> {
  const { client } = getConfiguredCloudinary(credentials);
  try {
    await client.api.create_folder(folderPath);
  } catch (err: unknown) {
    throw new Error(
      `Cloudinary error: ${extractCloudinaryError(err, "Cloudinary folder creation failed.")}`
    );
  }
}

export async function uploadBufferToCloudinary(params: {
  buffer: Buffer;
  folder: string;
  publicId: string;
  resourceType: "image" | "video" | "raw";
  credentials?: CloudinaryCredentials;
}): Promise<UploadApiResponse> {
  const { client } = getConfiguredCloudinary(params.credentials);

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder: params.folder,
        public_id: params.publicId,
        resource_type: params.resourceType,
        overwrite: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Cloudinary upload returned empty result."));
          return;
        }
        resolve(result);
      }
    );
    stream.end(params.buffer);
  });
}

export function generateSignedDirectUpload(params: {
  folder: string;
  publicId: string;
  resourceType: "image" | "video";
  credentials?: CloudinaryCredentials;
}) {
  const { client, creds } = getConfiguredCloudinary(params.credentials);
  const timestamp = Math.floor(Date.now() / 1000);
  const signParams: Record<string, string | number> = {
    timestamp,
    folder: params.folder,
    public_id: params.publicId,
  };

  const signature = client.utils.api_sign_request(signParams, creds.apiSecret);

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${creds.cloudName}/${params.resourceType}/upload`,
    apiKey: creds.apiKey,
    cloudName: creds.cloudName,
    timestamp,
    signature,
    folder: params.folder,
    publicId: params.publicId,
    resourceType: params.resourceType,
  };
}

export async function verifyCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "video" | "raw",
  credentials?: CloudinaryCredentials
): Promise<{
  publicId: string;
  bytes: number;
  format: string;
  width: number | null;
  height: number | null;
  duration: number | null;
  secureUrl: string;
  folder: string;
}> {
  const { client } = getConfiguredCloudinary(credentials);
  const resource = await client.api.resource(publicId, {
    resource_type: resourceType,
  });

  return {
    publicId: resource.public_id,
    bytes: Number(resource.bytes ?? 0),
    format: String(resource.format ?? ""),
    width: typeof resource.width === "number" ? resource.width : null,
    height: typeof resource.height === "number" ? resource.height : null,
    duration: typeof resource.duration === "number" ? resource.duration : null,
    secureUrl: String(resource.secure_url ?? ""),
    folder: String(resource.asset_folder ?? resource.folder ?? ""),
  };
}

export async function deleteCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "video" | "raw",
  credentials?: CloudinaryCredentials
): Promise<void> {
  const { client } = getConfiguredCloudinary(credentials);
  await client.uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  });
}
