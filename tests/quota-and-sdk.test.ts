import { describe, it, expect, vi } from "vitest";
import { createImageHub, ImageHubError } from "../packages/sdk/src/index";
import { QuotaExceededError } from "@/services/quota.service";

describe("@imagehub/sdk", () => {
  it("sends authenticated database query and storage requests", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")).toBe("Bearer ih_live_testkey");
      expect(headers.get("x-imagehub-project-id")).toBe("ih_proj_abc");

      if (url.endsWith("/api/v1/database/query")) {
        const body = JSON.parse(String(init?.body));
        expect(body.table).toBe("products");
        expect(body.filters).toEqual([{ column: "active", op: "eq", value: true }]);
        return new Response(JSON.stringify({ data: [{ id: 1, name: "Gift Box" }], count: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.endsWith("/api/v1/storage/files")) {
        return new Response(
          JSON.stringify({ files: [], total: 0, limit: 50, offset: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
    });

    const ih = createImageHub({
      projectId: "ih_proj_abc",
      apiKey: "ih_live_testkey",
      baseUrl: "https://imagehub.example.com",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const res = await ih.database.from("products").eq("active", true).select("*");
    expect(res.data).toHaveLength(1);
    expect(res.count).toBe(1);

    const files = await ih.storage.list();
    expect(files.total).toBe(0);
  });

  it("throws ImageHubError on non-2xx responses", async () => {
    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({ error: "Storage quota exceeded", code: "QUOTA_EXCEEDED" }),
        { status: 413, headers: { "Content-Type": "application/json" } }
      );
    });

    const ih = createImageHub({
      projectId: "ih_proj_abc",
      apiKey: "ih_live_testkey",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(ih.storage.usage()).rejects.toThrow(ImageHubError);
  });
});

describe("QuotaExceededError", () => {
  it("records available and requested bytes accurately", () => {
    const err = new QuotaExceededError(BigInt(1000), BigInt(2048));
    expect(err.availableBytes).toBe(BigInt(1000));
    expect(err.requestedBytes).toBe(BigInt(2048));
    expect(err.message).toContain("1000");
  });
});
