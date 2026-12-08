import { describe, expect, it, beforeEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { normalizeMiningState, persistQueries } from "./query-cache";

describe("normalizeMiningState", () => {
  it("fills fields an older saved state is missing (the wallet reads them)", () => {
    // A v1-era row: no serverPurchases, no shopTicketsGranted — the wallet
    // page reads state.serverPurchases.length, which threw on this shape.
    const state = normalizeMiningState({ coins: 12.5, gram: 1 });
    expect(state).not.toBeNull();
    expect(state?.coins).toBe(12.5);
    expect(state?.serverPurchases).toEqual([]);
    expect(state?.completedTasks).toEqual([]);
    expect(state?.paidBoxes).toEqual({});
    expect(state?.feePaid).toBe(false);
  });

  it("rejects non-object rows", () => {
    expect(normalizeMiningState(null)).toBeNull();
    expect(normalizeMiningState("coins")).toBeNull();
    expect(normalizeMiningState([1, 2])).toBeNull();
  });

  it("repairs wrong-typed fields instead of passing them through", () => {
    const state = normalizeMiningState({
      coins: "lots",
      gram: Number.NaN,
      serverPurchases: "none",
      adsWatched: "two",
    });
    expect(state?.coins).toBe(0);
    expect(state?.gram).toBe(0);
    expect(state?.serverPurchases).toEqual([]);
    expect(state?.adsWatched).toBe(0);
  });
});

describe("persistQueries restore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("restores a repaired mining state and drops a corrupt one", () => {
    const client = new QueryClient();
    localStorage.setItem(
      "lumi-cache-v2",
      JSON.stringify([
        [["lumi-mining"], { coins: 5 }],
        [["lumi-mining-bad"], "not-an-object"],
      ]),
    );
    persistQueries(client);
    const state = client.getQueryData<{ coins: number; serverPurchases: unknown[] }>([
      "lumi-mining",
    ]);
    expect(state?.coins).toBe(5);
    expect(state?.serverPurchases).toEqual([]);
  });

  it("ignores rows saved under the old v1 key", () => {
    const client = new QueryClient();
    localStorage.setItem(
      "lumi-cache-v1",
      JSON.stringify([[["lumi-mining"], { coins: 99, serverPurchases: undefined }]]),
    );
    persistQueries(client);
    expect(client.getQueryData(["lumi-mining"])).toBeUndefined();
  });
});
