import { describe, it, expect } from "vitest";
import {
  decryptWorkspaceSecret,
  encryptWorkspaceSecret,
} from "@/lib/crypto";
import { getDeploymentMode } from "@/lib/deployment";

describe("Multi-Tenant Workspace Encryption Isolation", () => {
  it("encrypts credentials with workspace AAD and prevents cross-workspace decryption", () => {
    const wsA = "ws-tenant-a-1111";
    const wsB = "ws-tenant-b-2222";
    const secret = JSON.stringify({ apiKey: "napi_secret_for_tenant_a" });

    const ciphertext = encryptWorkspaceSecret(secret, wsA, 1);
    expect(ciphertext.startsWith("v1:")).toBe(true);
    expect(ciphertext).not.toContain("napi_secret_for_tenant_a");

    // Same workspace decrypts cleanly
    expect(decryptWorkspaceSecret(ciphertext, wsA)).toBe(secret);

    // Different workspace MUST fail GCM authentication tag verification
    expect(() => decryptWorkspaceSecret(ciphertext, wsB)).toThrow();
  });

  it("resolves deployment mode safely", () => {
    const prev = process.env.IMAGEHUB_DEPLOYMENT_MODE;
    process.env.IMAGEHUB_DEPLOYMENT_MODE = "hosted";
    expect(getDeploymentMode()).toBe("hosted");

    process.env.IMAGEHUB_DEPLOYMENT_MODE = "self-hosted";
    expect(getDeploymentMode()).toBe("self-hosted");

    process.env.IMAGEHUB_DEPLOYMENT_MODE = prev;
  });
});
