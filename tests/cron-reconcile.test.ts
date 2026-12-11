import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockReconcile = vi.fn();
const mockSessionDeleteMany = vi.fn();
const mockAdminSessionDeleteMany = vi.fn();
const mockVerificationDeleteMany = vi.fn();
const mockResetDeleteMany = vi.fn();
const mockIdempotencyDeleteMany = vi.fn();

vi.mock("@/services/quota.service", () => ({
  reconcileExpiredReservations: () => mockReconcile(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    session: { deleteMany: (...args: unknown[]) => mockSessionDeleteMany(...args) },
    adminSession: { deleteMany: (...args: unknown[]) => mockAdminSessionDeleteMany(...args) },
    emailVerificationToken: { deleteMany: (...args: unknown[]) => mockVerificationDeleteMany(...args) },
    passwordResetToken: { deleteMany: (...args: unknown[]) => mockResetDeleteMany(...args) },
    idempotencyKey: { deleteMany: (...args: unknown[]) => mockIdempotencyDeleteMany(...args) },
  },
}));

import { GET, POST } from "@/app/api/cron/reconcile/route";

describe("Cron Reconcile Route (/api/cron/reconcile)", () => {
  beforeEach(() => {
    process.env.CRON_SECRET = "test-cron-secret-123456";
    mockReconcile.mockReset();
    mockSessionDeleteMany.mockReset();
    mockAdminSessionDeleteMany.mockReset();
    mockVerificationDeleteMany.mockReset();
    mockResetDeleteMany.mockReset();
    mockIdempotencyDeleteMany.mockReset();
  });

  it("rejects missing or invalid CRON_SECRET", async () => {
    const req1 = new NextRequest("http://localhost:3000/api/cron/reconcile");
    const res1 = await GET(req1);
    expect(res1.status).toBe(401);

    const req2 = new NextRequest("http://localhost:3000/api/cron/reconcile", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    const res2 = await POST(req2);
    expect(res2.status).toBe(401);
  });

  it("cleans up expired reservations, sessions, tokens, and idempotency keys idempotently", async () => {
    mockReconcile.mockResolvedValueOnce(2).mockResolvedValueOnce(0);
    mockSessionDeleteMany.mockResolvedValueOnce({ count: 3 }).mockResolvedValueOnce({ count: 0 });
    mockAdminSessionDeleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    mockVerificationDeleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    mockResetDeleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    mockIdempotencyDeleteMany.mockResolvedValueOnce({ count: 4 }).mockResolvedValueOnce({ count: 0 });

    const reqGet = new NextRequest("http://localhost:3000/api/cron/reconcile", {
      headers: { authorization: "Bearer test-cron-secret-123456" },
    });
    const first = await GET(reqGet);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      ok: true,
      releasedReservations: 2,
      purgedExpiredSessions: 4,
      purgedExpiredTokens: 2,
      purgedIdempotencyKeys: 4,
    });

    // Duplicate invocation is safe and idempotent
    const reqPost = new NextRequest("http://localhost:3000/api/cron/reconcile", {
      method: "POST",
      headers: { authorization: "Bearer test-cron-secret-123456" },
    });
    const second = await POST(reqPost);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({
      ok: true,
      releasedReservations: 0,
      purgedExpiredSessions: 0,
      purgedExpiredTokens: 0,
      purgedIdempotencyKeys: 0,
    });
  });
});
