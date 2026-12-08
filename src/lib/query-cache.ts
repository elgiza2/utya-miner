import type { QueryClient } from "@tanstack/react-query";
import { FLINT_CHARACTERS } from "./flint-characters";
import { initialMiningState, type MiningState } from "./mining";

// Bumped from lumi-cache-v1: v1 rows were restored verbatim with no shape
// check, so a mining state saved by an older build (missing fields the
// wallet reads, e.g. serverPurchases) could throw on render and land the
// player on the error page. Old rows are ignored, not migrated — the
// server is the source of truth and refetches within seconds.
const KEY = "lumi-cache-v2";
const CACHED = new Set(["lumi-mining", "lumi-tasks", "prices", "telegram-referrals"]);

/**
 * A restored mining state must have every field the pages read. Fill
 * anything missing from a fresh state instead of trusting the stored row.
 */
export function normalizeMiningState(data: unknown): MiningState | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const merged = { ...initialMiningState(), ...(data as Record<string, unknown>) };
  if (!Array.isArray(merged.completedTasks)) merged.completedTasks = [];
  if (!Array.isArray(merged.serverPurchases)) merged.serverPurchases = [];
  if (!Array.isArray(merged.shopTicketsGranted)) merged.shopTicketsGranted = [];
  if (typeof merged.paidBoxes !== "object" || merged.paidBoxes === null)
    merged.paidBoxes = {};
  if (typeof merged.coins !== "number" || !Number.isFinite(merged.coins)) merged.coins = 0;
  if (typeof merged.gram !== "number" || !Number.isFinite(merged.gram)) merged.gram = 0;
  if (typeof merged.adsWatched !== "number" || !Number.isFinite(merged.adsWatched)) merged.adsWatched = 0;
  if (typeof merged.feePaid !== "boolean") merged.feePaid = false;
  return merged as MiningState;
}

/** Browser-only: shows last-known data instantly on every page, then refreshes from the server. */
export function persistQueries(client: QueryClient) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as [unknown[], unknown][];
    for (const [key, data] of saved) {
      if (client.getQueryData(key)) continue;
      // The wallet reads serverPurchases/coinst/etc. off the cached mining
      // state, so only a shape-checked row may be restored; anything else
      // is dropped and refetched from the server.
      if (String(key[0]) === "lumi-mining") {
        const state = normalizeMiningState(data);
        if (state) client.setQueryData(key, state, { updatedAt: 0 });
        continue;
      }
      if (typeof data === "object" && data !== null) {
        client.setQueryData(key, data, { updatedAt: 0 });
      }
    }
  } catch {
    localStorage.removeItem(KEY);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = client.getQueryCache().subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const rows = client
        .getQueryCache()
        .getAll()
        .filter((q) => CACHED.has(String(q.queryKey[0])) && q.state.data !== undefined)
        .map((q) => [q.queryKey, q.state.data]);
      try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* storage full */ }
    }, 500);
  });
  // Warm the browser cache so page art appears immediately on navigation.
  // Bundled character art only — the old Lovable-hosted pointers 404 everywhere.
  for (const art of Object.values(FLINT_CHARACTERS)) new Image().src = art.url;
  return unsubscribe;
}
