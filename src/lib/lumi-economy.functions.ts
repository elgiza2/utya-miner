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
    return (await readPlayer(user.id)).state;
  });
export const miningAction = createServerFn({ method: "POST" })
  .inputValidator(
    identity.extend({
      action: z.enum(["start", "claim", "task", "convert", "ad", "fee", "purchase", "game"]),
      taskId: z.string().max(80).optional(),
      amount: z.number().finite().positive().max(1e12).optional(),
      game: z.enum(["flight", "g2048"]).optional(),
      score: z.number().int().min(0).max(100000).optional(),
      reference: z.string().min(1).max(16384).optional(),
      proof: z
        .object({
          runId: z.string().uuid(),
          inputs: z.array(z.number().int().min(0).max(36000)).max(10000),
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
  .inputValidator(identity.extend({ game: z.enum(["flight", "g2048"]) }))
  .handler(async ({ data }) => {
    const { telegramIdentity } = await import("./lumi-identity.server");
    const user = await telegramIdentity(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    const { data: run, error } = await supabaseAdmin
      .from("lumi_game_runs")
      .insert({ player_id: user.id, game: data.game, seed })
      .select("id,seed")
      .single();
    if (error) throw new Error("Could not start game.");
    return run;
  });
