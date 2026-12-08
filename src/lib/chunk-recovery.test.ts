import { describe, expect, it, beforeEach } from "vitest";
import {
  CHUNK_RELOAD_WINDOW_MS,
  chunkReloadUrl,
  isChunkLoadError,
  MAX_CHUNK_RELOADS,
  reloadForChunkError,
  shouldReloadForChunkError,
} from "./chunk-recovery";

describe("isChunkLoadError", () => {
  it("matches Vite chunk-load failures", () => {
    expect(
      isChunkLoadError(
        new Error(
          "Failed to fetch dynamically imported module: https://stone-livid.vercel.app/assets/wallet-CE9fBpfm.js",
        ),
      ),
    ).toBe(true);
    expect(isChunkLoadError(new Error("Loading chunk 42 failed"))).toBe(true);
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true);
  });

  it("does not match render or data errors", () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isChunkLoadError(new Error("Payment not confirmed yet"))).toBe(false);
    expect(isChunkLoadError("plain string failure")).toBe(false);
  });
});

describe("chunkReloadUrl", () => {
  it("adds a cache-busting _r param and keeps existing params", () => {
    const url = chunkReloadUrl("https://stone-livid.vercel.app/wallet?startapp=1", 123);
    expect(url).toBe("https://stone-livid.vercel.app/wallet?startapp=1&_r=123");
  });

  it("replaces a previous _r param instead of stacking one", () => {
    const url = chunkReloadUrl("https://stone-livid.vercel.app/wallet?_r=1", 2);
    expect(url).toBe("https://stone-livid.vercel.app/wallet?_r=2");
  });
});

describe("chunk reload budget", () => {
  beforeEach(() => {
    sessionStorage.clear();
    // jsdom does not navigate on location change; stub the setter via a
    // plain href assignment target the helper writes through.
    Object.defineProperty(window, "location", {
      value: new URL("https://stone-livid.vercel.app/wallet"),
      writable: true,
    });
  });

  it("allows a few reloads, then stops so a broken deploy cannot loop", () => {
    const now = 1_000_000;
    for (let attempt = 0; attempt < MAX_CHUNK_RELOADS; attempt++) {
      expect(shouldReloadForChunkError(now + attempt * 1000)).toBe(true);
      expect(reloadForChunkError(now + attempt * 1000)).toBe(true);
    }
    expect(shouldReloadForChunkError(now + 4000)).toBe(false);
    expect(reloadForChunkError(now + 4000)).toBe(false);
  });

  it("resets the budget after the window passes", () => {
    const now = 1_000_000;
    expect(reloadForChunkError(now)).toBe(true);
    expect(shouldReloadForChunkError(now + CHUNK_RELOAD_WINDOW_MS + 1)).toBe(true);
  });

  it("cache-busts the URL it navigates to", () => {
    const now = 1_000_000;
    reloadForChunkError(now);
    expect(window.location.href).toContain("_r=1000000");
  });
});
