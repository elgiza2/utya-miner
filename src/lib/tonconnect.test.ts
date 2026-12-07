import { describe, expect, it } from "vitest";
import { PUBLISHED_APP_ORIGIN, TON_MANIFEST_URL, tonManifestUrl } from "./tonconnect";

describe("wallet manifest", () => {
  it("uses the public API manifest for preview wallet connections", () => {
    expect(TON_MANIFEST_URL).toBe(
      "https://project--04bcb8aa-e035-4c8f-8c64-1f81a08cd4d2-dev.lovable.app/api/public/tonconnect-manifest.json",
    );
    expect(PUBLISHED_APP_ORIGIN).toBe(
      "https://utya-miner.lovable.app",
    );
    expect(tonManifestUrl()).toBe(TON_MANIFEST_URL);
  });

  it("serves the manifest from the current origin when that host is public", () => {
    const original = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...original,
        host: "utya-miner.lovable.app",
        origin: "https://utya-miner.lovable.app",
      },
    });
    expect(tonManifestUrl()).toBe(
      "https://utya-miner.lovable.app/api/public/tonconnect-manifest.json",
    );
    Object.defineProperty(window, "location", { configurable: true, value: original });
  });

  it("falls back to the published site on a private preview host", () => {
    const original = window.location;
    for (const host of [
      "project--0efdfcf8-93c3-4fc3-83bd-f0fa8eeb063b-dev.lovable.app",
      "id-preview--0efdfcf8-93c3-4fc3-83bd-f0fa8eeb063b.lovable.app",
    ]) {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: { ...original, host, origin: `https://${host}` },
      });
      expect(tonManifestUrl()).toBe(TON_MANIFEST_URL);
    }
    Object.defineProperty(window, "location", { configurable: true, value: original });
  });
});
