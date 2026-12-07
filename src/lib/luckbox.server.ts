import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { telegramIdentity, readPlayer } from "./lumi-identity.server";
import {
  BOX_DAILY_CAP,
  creditBoxReward,
  dayKey,
  grantDailyTicket,
  recordBoxOpened,
  spendTicket,
} from "./mining";
import { boxCost, rollBox, type BoxRoll, type BoxTier } from "./luckbox";

/** Save a computed state with optimistic-concurrency retry (up to 4 attempts). */
async function saveWithRetry(userId: number, compute: (state: Parameters<typeof grantDailyTicket>[0]) => ReturnType<typeof grantDailyTicket> | null) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(userId);
    const next = compute(state);
    if (next === null || next === state) return state;
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: userId,
      p_version: version,
      p_state: JSON.parse(JSON.stringify(next)),
    });
    if (error) throw new Error("Could not save your balance.");
    if (saved) return next;
  }
  throw new Error("Balance changed. Please try again.");
}

export async function claimDailyTicketServer(initData: string) {
  const user = await telegramIdentity(initData);
  const now = Date.now();
  return saveWithRetry(user.id, (state) => grantDailyTicket(state, now));
}

export interface OpenBoxResult {
  state: ReturnType<typeof grantDailyTicket>;
  rarity: BoxRoll["rarity"];
  amount: number;
  box: BoxTier;
  ticketsLeft: number;
  earnedToday: number;
}

export async function openLuckBoxServer(initData: string, box: BoxTier): Promise<OpenBoxResult> {
  const user = await telegramIdentity(initData);
  const now = Date.now();
  const cost = boxCost(box);
  const random01 = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
  const roll = rollBox(box, random01);
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(user.id);
    if (state.tickets < cost) throw new Error("Not enough tickets. Claim your daily ticket or buy a ticket pack.");
    const earnedToday = state.boxesDay === dayKey(now) ? state.boxesEarnedToday : 0;
    if (earnedToday >= BOX_DAILY_CAP) throw new Error("Daily luck box rewards reached. Come back tomorrow.");
    const next = recordBoxOpened(creditBoxReward(spendTicket(state), roll.amount, now), now);
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: user.id,
      p_version: version,
      p_state: JSON.parse(JSON.stringify(next)),
    });
    if (error) throw new Error("Could not save your balance.");
    if (saved) {
      return {
        state: next,
        rarity: roll.rarity,
        amount: Math.min(roll.amount, BOX_DAILY_CAP - earnedToday),
        box,
        ticketsLeft: next.tickets,
        earnedToday: next.boxesEarnedToday,
      };
    }
  }
  throw new Error("Balance changed. Please try again.");
}
