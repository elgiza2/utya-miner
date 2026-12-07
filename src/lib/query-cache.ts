import type { QueryClient } from "@tanstack/react-query";
import homeArt from "@/assets/pengu/home-ducks.webp.asset.json";
import referArt from "@/assets/pengu/refer-ducks.webp.asset.json";
import tasksArt from "@/assets/pengu/tasks-duck.webp.asset.json";
import flightArt from "@/assets/pengu/game-flight-duck.webp.asset.json";
import g2048Art from "@/assets/pengu/game-2048-duck.webp.asset.json";

const KEY = "lumi-cache-v1";
const CACHED = new Set(["lumi-mining", "lumi-tasks", "prices", "telegram-referrals"]);

/** Browser-only: shows last-known data instantly on every page, then refreshes from the server. */
export function persistQueries(client: QueryClient) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as [unknown[], unknown][];
    for (const [key, data] of saved) if (!client.getQueryData(key)) client.setQueryData(key, data, { updatedAt: 0 });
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
  for (const art of [homeArt, referArt, tasksArt, flightArt, g2048Art]) new Image().src = art.url;
  return unsubscribe;
}
