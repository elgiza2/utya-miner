import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readPlayer: vi.fn(),
  from: vi.fn(),
}));

vi.mock("./lumi-identity.server", () => ({
  readPlayer: mocks.readPlayer,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from },
}));

import { createOrder } from "./shop.server";
import { LUCK_PRODUCTS, SHOP_PRODUCTS } from "./shop";
import { initialMiningState } from "./mining";
import { decodeTonComment } from "./ton-payment";

/** Minimal chainable stand-in for a supabase-js query builder. */
function chainQuery(terminalResult: { data: unknown; error: unknown }) {
  const q: any = {
    maybeSingle: async () => terminalResult,
    single: async () => terminalResult,
  };
  q.select = () => q;
  q.eq = () => q;
  q.order = () => q;
  q.limit = () => q;
  q.insert = () => q;
  return q;
}

describe("createOrder (regression: 'Could not create purchase')", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.readPlayer.mockResolvedValue({
      state: { ...initialMiningState(), boostUntil: 0 },
      version: 1,
    });
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  const orderFor = (product: string, ton: number) => {
    const orderId = "11111111-2222-3333-4444-555555555555";
    mocks.from
      .mockReturnValueOnce(chainQuery({ data: null, error: null }))
      .mockReturnValueOnce(
        chainQuery({ data: { id: orderId, ton_nano: Math.round(ton * 1e9) }, error: null }),
      );
    return { orderId };
  };

  it("creates an order for EVERY catalog product, not just 'box' and 'boost'", async () => {
    // The live table used to carry CHECK(product IN ('box','attempts','boost')),
    // so every product added since v3 failed its INSERT with
    // "Could not create purchase" before any payment. The code path must
    // accept the whole catalog; the DB allowlist is gone (see migration).
    for (const product of [...SHOP_PRODUCTS, ...LUCK_PRODUCTS]) {
      const { orderId } = orderFor(product.id, product.ton);
      const result = await createOrder(7, product.id as Parameters<typeof createOrder>[1]);
      expect(result.id).toBe(orderId);
      const message = result.transaction.messages[0]!;
      expect(message.amount).toBe(String(Math.round(product.ton * 1e9)));
      expect(decodeTonComment(message.payload)).toBe(`utya-shop:${orderId}`);
    }
  });

  it("throws 'Unknown product' for ids outside the catalog", async () => {
    await expect(createOrder(7, "no-such-product" as never)).rejects.toThrow("Unknown product");
  });

  it("logs the underlying DB error when the insert fails, instead of failing silently", async () => {
    // A failed insert used to leave zero trace: server functions log nothing
    // and Vercel showed no error group, so the CHECK violation could only be
    // found by reading the schema. The log is what makes the next failure
    // diagnosable from Vercel runtime logs.
    const dbError = {
      code: "23514",
      message:
        'new row for relation "lumi_shop_orders" violates check constraint "lumi_shop_orders_product_check"',
      details: 'Failing row contains (..., wooden-box, ...).',
    };
    mocks.from
      .mockReturnValueOnce(chainQuery({ data: null, error: null }))
      .mockReturnValueOnce(chainQuery({ data: null, error: dbError }));
    await expect(createOrder(7, "wooden-box")).rejects.toThrow("Could not create purchase");
    expect(errorSpy).toHaveBeenCalled();
    const logged = errorSpy.mock.calls.flat();
    expect(JSON.stringify(logged)).toContain("23514");
    expect(JSON.stringify(logged)).toContain("wooden-box");
  });
});

describe("lumi_shop_orders product CHECK migration", () => {
  it("a migration drops the stale product allowlist", () => {
    const dir = join(process.cwd(), "supabase", "migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    const drops = files.filter((f) => {
      const sql = readFileSync(join(dir, f), "utf8");
      return (
        sql.includes("lumi_shop_orders") &&
        sql.includes("DROP CONSTRAINT") &&
        sql.includes("product")
      );
    });
    expect(drops.length).toBeGreaterThan(0);
  });
});
