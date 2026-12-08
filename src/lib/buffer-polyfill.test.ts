/**
 * Regression test for the /wallet crash (Dec 8, 2026): `@ton/core` touches
 * the Node `Buffer` global while its modules are being evaluated
 * (`BitString.EMPTY = new BitString(Buffer.alloc(0), 0, 0)`), and browsers
 * have no `Buffer` — so the wallet route threw
 * `ReferenceError: Buffer is not defined` on every load. SSR rendered fine
 * (Node has `Buffer`), which is why the crash was first misdiagnosed as a
 * stale-chunk problem.
 *
 * These tests simulate a browser by removing the `Buffer` global, then
 * prove importing the polyfill first makes `@ton/core` — and the wallet's
 * payment helpers — load and work. (The companion file
 * buffer-polyfill-missing.test.ts proves a fresh `@ton/core` import throws
 * without Buffer; it lives in its own file because a failed import poisons
 * Vitest's module cache for the rest of the file.)
 */
import { describe, expect, it, vi } from "vitest";

const g = globalThis as unknown as Record<string, unknown>;

/** Remove the `Buffer` global the way a browser lacks it. */
function removeBufferGlobal(): void {
  try {
    delete g["Buffer"];
  } catch {
    // Non-configurable in this environment — fall through to assignment.
  }
  if (typeof g["Buffer"] !== "undefined") {
    g["Buffer"] = undefined;
  }
}

describe("buffer polyfill (wallet crash regression)", () => {
  it("the polyfill restores Buffer so @ton/core and payments load", async () => {
    const original = g["Buffer"];
    removeBufferGlobal();
    expect(typeof g["Buffer"]).toBe("undefined");
    try {
      vi.resetModules();
      const { ensureBuffer } = await import("./buffer-polyfill");
      ensureBuffer();
      expect(typeof g["Buffer"]).toBe("function");

      const { beginCell } = await import("@ton/core");
      const { commentPayload } = await import("./payments");
      const { decodeTonComment } = await import("./ton-payment");

      // The wallet's fee payload round-trips through a real Buffer-backed
      // BOC cell — the same code path the fee payment uses in the browser.
      const payload = commentPayload("utya-fee:123");
      expect(typeof payload).toBe("string");
      expect(decodeTonComment(payload)).toBe("utya-fee:123");
      expect(beginCell().storeUint(0, 32).endCell().toBoc().length).toBeGreaterThan(0);
    } finally {
      g["Buffer"] = original;
      vi.resetModules();
    }
  });
});
