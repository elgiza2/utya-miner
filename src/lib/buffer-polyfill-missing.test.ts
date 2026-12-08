/**
 * Companion to buffer-polyfill.test.ts — kept in its OWN file on purpose:
 * a failed `@ton/core` import poisons Vitest's module cache for the rest
 * of the file, so the "it throws" check and the "the polyfill fixes it"
 * check cannot share a file (each file gets a fresh module registry).
 *
 * Proves the /wallet crash is real and detectable: with no `Buffer`
 * global (as in a browser), a fresh `@ton/core` import throws at module
 * evaluation time (`BitString.EMPTY = new BitString(Buffer.alloc(0),…)`).
 */
import { describe, expect, it, vi } from "vitest";

const g = globalThis as unknown as Record<string, unknown>;

describe("buffer polyfill — missing Buffer (wallet crash)", () => {
  it("a fresh @ton/core import without Buffer throws", async () => {
    const original = g["Buffer"];
    try {
      delete g["Buffer"];
    } catch {
      // Non-configurable in this environment — fall through to assignment.
    }
    if (typeof g["Buffer"] !== "undefined") {
      g["Buffer"] = undefined;
    }
    expect(typeof g["Buffer"]).toBe("undefined");
    try {
      vi.resetModules();
      await expect(import("@ton/core")).rejects.toThrow(
        /Buffer is not defined|Cannot read properties of undefined/,
      );
    } finally {
      g["Buffer"] = original;
      vi.resetModules();
    }
  });
});
