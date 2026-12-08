import { afterEach, describe, expect, it, vi } from "vitest";
import { Address, beginCell } from "@ton/core";
import {
  decodeTonComment,
  matchChargeOnChain,
  matchTonCenterPayment,
  matchTonPayment,
} from "./ton-payment";

/**
 * Fixtures mirror the REAL provider shapes captured live on Dec 8, 2026
 * (TonCenter getTransactions and TonAPI events for the merchant wallet).
 * All addresses, amounts, comments and ids here are synthetic — no real
 * wallet, order or user identifiers appear in tests.
 */
const MERCHANT_RAW = `0:${"ab".repeat(32)}`;
const MERCHANT_EQ = Address.parse(MERCHANT_RAW).toString();
const SENDER_RAW = `0:${"12".repeat(32)}`;
const SENDER_EQ = Address.parse(SENDER_RAW).toString();
const OTHER_RAW = `0:${"34".repeat(32)}`;
const OTHER_EQ = Address.parse(OTHER_RAW).toString();

const commentCell = (comment: string) =>
  beginCell().storeUint(0, 32).storeStringTail(comment).endCell().toBoc().toString("base64");

const tonCenterTx = (overrides: Record<string, unknown> = {}) => ({
  utime: 1000,
  transaction_id: { lt: "123", hash: "abc" },
  in_msg: {
    source: SENDER_EQ,
    destination: MERCHANT_EQ,
    value: "200000000",
    msg_data: { body: commentCell("utya-shop:order-1") },
  },
  ...overrides,
});
const tonCenterBody = (txs: unknown[]) => ({ ok: true, result: txs });

const tonApiEvent = (amount = 200000000, comment = "utya-shop:order-1") => ({
  events: [
    {
      event_id: "evt-1",
      timestamp: 1000,
      in_progress: false,
      actions: [
        {
          type: "TonTransfer",
          status: "ok",
          TonTransfer: { recipient: { address: MERCHANT_RAW }, amount, comment },
        },
      ],
    },
  ],
});

describe("decodeTonComment", () => {
  it("round-trips the app's own comment cell", () => {
    expect(decodeTonComment(commentCell("utya-fee:123"))).toBe("utya-fee:123");
  });
  it("returns null for the empty message body real transfers carry", () => {
    // Captured live: a comment-less transfer body is an empty cell BOC.
    expect(decodeTonComment("te6cckEBAQEAAgAAAEysuc0=")).toBeNull();
  });
  it("returns null for non-text payloads and garbage", () => {
    const opCell = beginCell().storeUint(0x7362d09c, 32).endCell().toBoc().toString("base64");
    expect(decodeTonComment(opCell)).toBeNull();
    expect(decodeTonComment("not-base64!!!")).toBeNull();
    expect(decodeTonComment("")).toBeNull();
  });
});

describe("matchTonCenterPayment", () => {
  it("accepts the exact recipient, amount, comment and time", () => {
    expect(
      matchTonCenterPayment(tonCenterBody([tonCenterTx()]), MERCHANT_RAW, 200000000, "utya-shop:order-1", 999),
    ).toBe("123:abc");
  });
  it("rejects underpayments, other comments, other recipients and old transfers", () => {
    const body = tonCenterBody([tonCenterTx()]);
    expect(matchTonCenterPayment(body, MERCHANT_RAW, 100000000, "utya-shop:order-1", 999)).toBeNull();
    expect(matchTonCenterPayment(body, MERCHANT_RAW, 200000000, "utya-shop:other", 999)).toBeNull();
    expect(matchTonCenterPayment(body, OTHER_RAW, 200000000, "utya-shop:order-1", 999)).toBeNull();
    expect(matchTonCenterPayment(body, MERCHANT_RAW, 200000000, "utya-shop:order-1", 1001)).toBeNull();
  });
  it("rejects transfers from another sender when a sender is required", () => {
    const body = tonCenterBody([tonCenterTx()]);
    expect(
      matchTonCenterPayment(body, MERCHANT_RAW, 200000000, "utya-shop:order-1", 999, OTHER_RAW),
    ).toBeNull();
    expect(
      matchTonCenterPayment(body, MERCHANT_RAW, 200000000, "utya-shop:order-1", 999, SENDER_RAW),
    ).toBe("123:abc");
  });
  it("matches a comment-less legacy transfer only by sender", () => {
    const legacy = tonCenterTx({ in_msg: { source: SENDER_EQ, destination: MERCHANT_EQ, value: "500000000", msg_data: { body: "" } } });
    const body = tonCenterBody([legacy]);
    expect(matchTonCenterPayment(body, MERCHANT_RAW, 500000000, "", 999, SENDER_RAW)).toBe("123:abc");
    // A commented transfer never satisfies a comment-less check.
    const commented = tonCenterBody([tonCenterTx()]);
    expect(matchTonCenterPayment(commented, MERCHANT_RAW, 200000000, "", 999, SENDER_RAW)).toBeNull();
  });
  it("throws on an unusable provider response", () => {
    expect(() => matchTonCenterPayment({ ok: false, result: [] }, MERCHANT_RAW, 1, "", 0)).toThrow(
      "TON confirmation response unavailable",
    );
    expect(() => matchTonCenterPayment({ nope: true }, MERCHANT_RAW, 1, "", 0)).toThrow(
      "TON confirmation response unavailable",
    );
  });
});

describe("matchChargeOnChain", () => {
  afterEach(() => vi.unstubAllGlobals());

  const opts = { destination: MERCHANT_RAW, nano: 200000000, comment: "utya-shop:order-1", after: 999 };

  it("takes the fast TonCenter path and never calls TonAPI", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("toncenter.com")) return Response.json(tonCenterBody([tonCenterTx()]));
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetcher);
    await expect(matchChargeOnChain(opts)).resolves.toBe("123:abc");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("falls back to TonAPI when TonCenter times out", async () => {
    const fetcher = vi.fn((url: string, init?: RequestInit) => {
      if (url.includes("toncenter.com")) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        });
      }
      return Promise.resolve(Response.json(tonApiEvent()));
    });
    vi.stubGlobal("fetch", fetcher);
    await expect(matchChargeOnChain({ ...opts, timeoutMs: 10 })).resolves.toBe("evt-1");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("falls back to TonAPI when TonCenter holds no match", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("toncenter.com")) return Response.json(tonCenterBody([]));
      return Response.json(tonApiEvent());
    });
    vi.stubGlobal("fetch", fetcher);
    await expect(matchChargeOnChain(opts)).resolves.toBe("evt-1");
  });

  it("returns null when neither provider holds the payment", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("toncenter.com")) return Response.json(tonCenterBody([]));
      return Response.json(tonApiEvent(100000000));
    });
    vi.stubGlobal("fetch", fetcher);
    await expect(matchChargeOnChain(opts)).resolves.toBeNull();
  });

  it("throws when both providers are unusable", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("toncenter.com")) return new Response("boom", { status: 500 });
      return new Response("boom", { status: 500 });
    });
    vi.stubGlobal("fetch", fetcher);
    await expect(matchChargeOnChain(opts)).rejects.toThrow("TON confirmation unavailable");
  });
});

describe("matchTonPayment (TonAPI, unchanged)", () => {
  it("still accepts the exact confirmed transfer", () => {
    expect(matchTonPayment(tonApiEvent(), MERCHANT_RAW, 200000000, "utya-shop:order-1", 999)).toBe("evt-1");
  });
});
