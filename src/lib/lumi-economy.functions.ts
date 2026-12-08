import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
const identity = z.object({ initData: z.string().min(1).max(16384) });
export const readMining = createServerFn({ method: "POST" })
  .inputValidator(identity)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { telegramIdentity, readPlayer } = await import("./lumi-identity.server");
    const user = await telegramIdentity(data.initData);
    const first = await readPlayer(user.id);
    if (first.state.welcomeClaimed) return first.state;
    // First open for a player who has not received the welcome bonus yet:
    // credit it once, in FLNT at the live price. Prices are only fetched
    // when a credit is actually pending, so normal reads add no extra call.
    const { fetchPrices } = await import("./gram-price");
    const prices = await fetchPrices();
    // No real price yet: leave the state untouched; the next open retries.
    if (!prices.coin) return first.state;
    const { creditWelcomeBalance } = await import("./mining");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let current = first;
    for (let attempt = 0; attempt < 2; attempt++) {
      const credited = creditWelcomeBalance(current.state, prices.coin, user.id);
      if (credited === current.state) return current.state;
      try {
        const { data: saved } = await supabaseAdmin.rpc("lumi_save_state", {
          p_id: user.id,
          p_version: current.version,
          p_state: JSON.parse(JSON.stringify(credited)),
        });
        if (saved) return credited;
      } catch {
        // Saving failed: return the last read state; the next open retries.
        return current.state;
      }
      // Version conflict (another write won): re-read once and retry.
      current = await readPlayer(user.id);
    }
    return current.state;
  });
export const miningAction = createServerFn({ method: "POST" })
  .inputValidator(
    identity.extend({
      action: z.enum(["start", "claim", "task", "convert", "ad", "fee", "purchase", "game", "withdraw"]),
      taskId: z.string().max(80).optional(),
      amount: z.number().finite().positive().max(1e12).optional(),
      asset: z.enum(["FLNT", "GRAM"]).optional(),
      address: z.string().min(1).max(128).optional(),
      game: z.enum(["flight", "g2048", "drop", "memory"]).optional(),
      score: z.number().int().min(0).max(100000).optional(),
      reference: z.string().min(1).max(16384).optional(),
      proof: z
        .object({
          runId: z.string().uuid(),
          inputs: z.array(z.number().int().min(0).max(3600000)).max(10000),
          ticks: z.number().int().min(0).max(36000),
        })
        .optional(),
      serverId: z.string().max(80).optional(),
    }),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { performMiningAction } = await import("./lumi-economy.server");
    return performMiningAction(data);
  });

export const beginGame = createServerFn({ method: "POST" })
  .inputValidator(identity.extend({ game: z.enum(["flight", "g2048", "drop", "memory"]) }))
  .handler(async ({ data }) => {
    const { telegramIdentity } = await import("./lumi-identity.server");
    const user = await telegramIdentity(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    if (data.game === "drop" || data.game === "memory") {
      const { data: id, error } = await supabaseAdmin.rpc("lumi_begin_arcade", { p_player: user.id, p_game: data.game, p_seed: seed });
      if (error || !id) throw new Error("Daily attempts used. Try again tomorrow or use extra plays.");
      return { id, seed };
    }
    const { data: run, error } = await supabaseAdmin
      .from("lumi_game_runs")
      .insert({ player_id: user.id, game: data.game, seed })
      .select("id,seed")
      .single();
    if (error) throw new Error("Could not start game.");
    return run;
  });
