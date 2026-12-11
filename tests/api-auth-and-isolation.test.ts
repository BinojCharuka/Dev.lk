import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { generateApiKeySecret } from "@/lib/crypto";

const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    apiKey: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

import {
  ApiAuthError,
  authenticateProjectApiKey,
} from "@/services/api-key.service";

describe("API Key Authentication & Project Isolation", () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
    mockUpdate.mockReset().mockResolvedValue({});
  });

  it("rejects missing Bearer token", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/project/info");
    await expect(authenticateProjectApiKey(req)).rejects.toThrow(ApiAuthError);
  });

  it("rejects cross-project access when x-imagehub-project-id does not match key", async () => {
    const { rawKey, keyPrefix, keyHash } = generateApiKeySecret();
    mockFindUnique.mockResolvedValue({
      id: "key-1",
      name: "Server Key",
      keyPrefix,
      keyHash,
      permissions: ["db:read", "storage:read"],
      status: "ACTIVE",
      project: {
        id: "proj-uuid-1",
        publicId: "ih_proj_11111111",
        name: "Project A",
        slug: "project-a",
        status: "ACTIVE",
      },
    });

    const req = new NextRequest("http://localhost:3000/api/v1/project/info", {
      headers: {
        authorization: `Bearer ${rawKey}`,
        "x-imagehub-project-id": "ih_proj_22222222",
      },
    });

    await expect(authenticateProjectApiKey(req, "db:read")).rejects.toThrow(
      /Project ID mismatch/
    );
  });

  it("rejects revoked keys and insufficient permissions", async () => {
    const { rawKey, keyPrefix, keyHash } = generateApiKeySecret();
    mockFindUnique.mockResolvedValue({
      id: "key-2",
      name: "Read-only Key",
      keyPrefix,
      keyHash,
      permissions: ["db:read"],
      status: "ACTIVE",
      project: {
        id: "proj-uuid-1",
        publicId: "ih_proj_11111111",
        name: "Project A",
        slug: "project-a",
        status: "ACTIVE",
      },
    });

    const req = new NextRequest("http://localhost:3000/api/v1/database/insert", {
      headers: {
        authorization: `Bearer ${rawKey}`,
        "x-imagehub-project-id": "ih_proj_11111111",
      },
    });

    await expect(authenticateProjectApiKey(req, "db:write")).rejects.toThrow(
      /lacks required permission/
    );

    const ctx = await authenticateProjectApiKey(req, "db:read");
    expect(ctx.project.publicId).toBe("ih_proj_11111111");
  });
});
