import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey(keyVersion = 1): Buffer {
  const versioned =
    keyVersion > 1
      ? process.env[`ENCRYPTION_KEY_V${keyVersion}`]
      : process.env.ENCRYPTION_KEY;
  const raw = versioned || process.env.ENCRYPTION_KEY;

  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ENCRYPTION_KEY environment variable is required in production.");
    }
    return crypto.createHash("sha256").update("imagehub-dev-encryption-key").digest();
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

function getApiKeyPepper(): string {
  const pepper = process.env.API_KEY_PEPPER;
  if (!pepper) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("API_KEY_PEPPER environment variable is required in production.");
    }
    return "imagehub-dev-api-key-pepper";
  }
  return pepper;
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey(1);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format.");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey(1);
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  const encrypted = Buffer.from(dataHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

/**
 * Encrypts workspace-scoped credentials using AES-256-GCM with workspaceId bound as AAD.
 * Prevents ciphertext from being transplanted or decrypted under a different workspace.
 */
export function encryptWorkspaceSecret(
  plaintext: string,
  workspaceId: string,
  keyVersion = 1
): string {
  const key = getEncryptionKey(keyVersion);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(`workspace:${workspaceId}`, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v${keyVersion}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptWorkspaceSecret(
  ciphertext: string,
  workspaceId: string
): string {
  const parts = ciphertext.split(":");
  if (parts.length === 4 && parts[0].startsWith("v")) {
    const keyVersion = Number(parts[0].slice(1)) || 1;
    const [, ivHex, tagHex, dataHex] = parts;
    const key = getEncryptionKey(keyVersion);
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(tagHex, "hex");
    const encrypted = Buffer.from(dataHex, "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAAD(Buffer.from(`workspace:${workspaceId}`, "utf8"));
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  }
  return decryptSecret(ciphertext);
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHmac("sha256", getApiKeyPepper()).update(rawKey).digest("hex");
}

export function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET || "imagehub-dev-session-secret";
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export function generateProjectPublicId(): string {
  return `ih_proj_${crypto.randomBytes(8).toString("hex")}`;
}

export function generateApiKeySecret(): {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const randomPart = crypto.randomBytes(24).toString("hex");
  const rawKey = `ih_live_${randomPart}`;
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
