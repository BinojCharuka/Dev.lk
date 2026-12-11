import { describe, it, expect } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  generateApiKeySecret,
  hashApiKey,
  safeEqual,
} from "@/lib/crypto";
import { isValidSqlIdentifier, dbQuerySchema } from "@/lib/validation";
import {
  validateDeclaredFile,
  verifyFileMagicBytes,
} from "@/services/file-validation";

describe("Crypto & Key Generation", () => {
  it("encrypts and decrypts secrets with AES-256-GCM", () => {
    const uri = "postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require";
    const encrypted = encryptSecret(uri);
    expect(encrypted).not.toContain("pass");
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(uri);
  });

  it("generates high-entropy API keys and deterministic HMAC hashes", () => {
    const k1 = generateApiKeySecret();
    const k2 = generateApiKeySecret();
    expect(k1.rawKey).toMatch(/^ih_live_[0-9a-f]{48}$/);
    expect(k1.keyPrefix).toBe(k1.rawKey.slice(0, 16));
    expect(k1.keyHash).toBe(hashApiKey(k1.rawKey));
    expect(k1.keyHash).not.toBe(k2.keyHash);
    expect(safeEqual(k1.keyHash, hashApiKey(k1.rawKey))).toBe(true);
    expect(safeEqual(k1.keyHash, k2.keyHash)).toBe(false);
  });
});

describe("SQL Identifier & Query Validation", () => {
  it("accepts valid table and column identifiers", () => {
    expect(isValidSqlIdentifier("products")).toBe(true);
    expect(isValidSqlIdentifier("user_profiles_2")).toBe(true);
  });

  it("rejects SQL injection attempts in identifiers", () => {
    expect(isValidSqlIdentifier("products; DROP TABLE users;--")).toBe(false);
    expect(isValidSqlIdentifier("1bad_table")).toBe(false);
    expect(isValidSqlIdentifier('products" OR 1=1')).toBe(false);
  });

  it("validates structured query payloads", () => {
    const valid = dbQuerySchema.safeParse({
      table: "products",
      columns: ["id", "name", "price"],
      filters: [{ column: "price", op: "gte", value: 100 }],
      orderBy: { column: "price", direction: "desc" },
      limit: 20,
      offset: 0,
    });
    expect(valid.success).toBe(true);

    const invalid = dbQuerySchema.safeParse({
      table: "products; SELECT 1",
    });
    expect(invalid.success).toBe(false);
  });
});

describe("File Type & Magic Byte Validation", () => {
  it("blocks dangerous extensions like .svg, .html, .js, .php", () => {
    expect(
      validateDeclaredFile({
        filename: "payload.svg",
        mimeType: "image/svg+xml",
        sizeBytes: 1024,
      }).valid
    ).toBe(false);

    expect(
      validateDeclaredFile({
        filename: "shell.php",
        mimeType: "application/x-php",
        sizeBytes: 512,
      }).valid
    ).toBe(false);
  });

  it("verifies PNG and JPEG magic bytes and rejects spoofed headers", () => {
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(verifyFileMagicBytes(pngHeader, "image/png").valid).toBe(true);
    expect(verifyFileMagicBytes(pngHeader, "image/jpeg").valid).toBe(false);

    const jpegHeader = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    expect(verifyFileMagicBytes(jpegHeader, "image/jpeg").valid).toBe(true);
  });
});
