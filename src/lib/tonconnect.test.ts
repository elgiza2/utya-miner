import { describe, expect, it } from "vitest";
import { PUBLISHED_APP_ORIGIN, TON_MANIFEST_URL, tonManifestUrl, tonManifestUrlForHost } from "./tonconnect";

describe("wallet manifest", () => {
  it("uses the public Vercel production manifest for preview wallet connections", () => {
    expect(TON_MANIFEST_URL).toBe(
      "https://stone-livid.vercel.app/api/public/tonconnect-manifest.json",
    );
    expect(PUBLISHED_APP_ORIGIN).toBe(
      "https://stone-livid.vercel.app",
    );
    expect(tonManifestUrl()).toBe(TON_MANIFEST_URL);
  });

  it("serves the manifest from the current origin when that host is public", () => {
    const original = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...original,
        host: "stone-livid.vercel.app",
        origin: "https://stone-livid.vercel.app",
      },
    });
    expect(tonManifestUrl()).toBe(
      "https://stone-livid.vercel.app/api/public/tonconnect-manifest.json",
    );
    Object.defineProperty(window, "location", { configurable: true, value: original });
  });

  it("falls back to the published site on a private preview host", () => {
    const original = window.location;
    for (const host of [
      "project--0efdfcf8-93c3-4fc3-83bd-f0fa8eeb063b-dev.lovable.app",
      "id-preview--0efdfcf8-93c3-4fc3-83bd-f0fa8eeb063b.lovable.app",
      "stone-p2tq97dhj-elgizanewio-8265.vercel.app",
      "stone-abc123-elgizanewio-8265.vercel.app",
      "localhost:5173",
    ]) {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: { ...original, host, origin: `https://${host}` },
      });
      expect(tonManifestUrl()).toBe(TON_MANIFEST_URL);
    }
    Object.defineProperty(window, "location", { configurable: true, value: original });
  });

  it("falls back to production for Vercel previews and empty hosts (pure helper)", () => {
    expect(tonManifestUrlForHost("stone-p2tq97dhj-elgizanewio-8265.vercel.app")).toBe(TON_MANIFEST_URL);
    expect(tonManifestUrlForHost("utya-miner.lovable.app")).toBe(
      "https://utya-miner.lovable.app/api/public/tonconnect-manifest.json",
    );
    expect(tonManifestUrlForHost(null)).toBe(TON_MANIFEST_URL);
    expect(tonManifestUrlForHost(undefined)).toBe(TON_MANIFEST_URL);
    expect(tonManifestUrlForHost("")).toBe(TON_MANIFEST_URL);
  });
});
