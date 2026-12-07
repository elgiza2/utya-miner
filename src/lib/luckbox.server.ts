import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { telegramIdentity, readPlayer } from "./lumi-identity.server";
import {
  BOX_DAILY_CAP,
  GRAM_DAILY_CAP,
  claimFreeSpin,
  creditBoxReward,
  creditGramReward,
  dayKey,
  grantDailyTicket,
  grantPaidSpins,
  paidBoxCount,
  recordBoxOpened,
  recordSpin,
  spendPaidBox,
  spendPaidSpin,
  spendTickets,
} from "./mining";
import {
  SPIN_TICKET_COST,
  boxCost,
  boxTonCost,
  rollBox,
  rollSpin,
  type BoxRoll,
  type BoxTier,
  type PrizeCurrency,
} from "./luckbox";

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
  currency: PrizeCurrency;
  amount: number;
  box: BoxTier;
  ticketsLeft: number;
  earnedToday: number;
  gramEarnedToday: number;
}

const cryptoRandom = () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;

export async function openLuckBoxServer(initData: string, box: BoxTier, payment: "tickets" | "ton" = "tickets"): Promise<OpenBoxResult> {
  const user = await telegramIdentity(initData);
  const now = Date.now();
  const cost = boxCost(box);
  const ton = boxTonCost(box);
  // Every box can be opened with tickets OR TON — the player chooses at open
  // time. Diamond/Mythic have no ticket price, so they are TON-only.
  if (payment === "tickets" && cost <= 0) {
    throw new Error("This box can only be opened with TON.");
  }
  if (payment === "ton" && ton <= 0) {
    throw new Error("This box cannot be bought with TON.");
  }
  const tonBox = payment === "ton";
  const roll = rollBox(box, cryptoRandom(), cryptoRandom());
  const cap = roll.currency === "FLNT" ? BOX_DAILY_CAP : GRAM_DAILY_CAP;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(user.id);
    if (tonBox) {
      if (paidBoxCount(state, box) < 1) {
        throw new Error("No paid opens left for this box. Buy it with TON first.");
      }
    } else if (state.tickets < cost) {
      throw new Error("Not enough tickets. Claim your daily ticket or buy a ticket pack.");
    }
    const earnedToday =
      roll.currency === "FLNT"
        ? state.boxesDay === dayKey(now)
          ? state.boxesEarnedToday
          : 0
        : (state.gramDay ?? state.boxesDay) === dayKey(now)
          ? (state.gramEarnedToday ?? 0)
          : 0;
    if (earnedToday >= cap) {
      throw new Error(
        roll.currency === "FLNT"
          ? "Daily luck box rewards reached. Come back tomorrow."
          : "Daily GRAM luck rewards reached. Come back tomorrow.",
      );
    }
    const paid = tonBox
      ? spendPaidBox(state, box)
      // Charge the box's full ticket cost (Silver 3, Gold 5) — never just 1.
      : spendTickets(state, cost);
    const credited =
      roll.currency === "FLNT"
        ? creditBoxReward(paid, roll.amount, now)
        : creditGramReward(paid, roll.amount, now);
    const next = recordBoxOpened(credited, now);
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: user.id,
      p_version: version,
      p_state: JSON.parse(JSON.stringify(next)),
    });
    if (error) throw new Error("Could not save your balance.");
    if (saved) {
      const creditedAmount =
        roll.currency === "FLNT"
          ? Math.min(roll.amount, BOX_DAILY_CAP - earnedToday)
          : Math.floor(Math.min(roll.amount, GRAM_DAILY_CAP - earnedToday) * 100) / 100;
      return {
        state: next,
        rarity: roll.rarity,
        currency: roll.currency,
        amount: creditedAmount,
        box,
        ticketsLeft: next.tickets,
        earnedToday: next.boxesEarnedToday,
        gramEarnedToday: next.gramEarnedToday ?? 0,
      };
    }
  }
  throw new Error("Balance changed. Please try again.");
}

export type SpinPayment = "free" | "tickets" | "ton";

export interface SpinResult {
  state: ReturnType<typeof grantDailyTicket>;
  segment: number;
  label: string;
  currency: PrizeCurrency | "TICKET";
  amount: number;
  spinsToday: number;
}

/** Spin the lucky wheel. Payment is one free spin/day, 2 tickets, or a paid spin credit. */
export async function spinLuckWheelServer(initData: string, payment: SpinPayment): Promise<SpinResult> {
  const user = await telegramIdentity(initData);
  const now = Date.now();
  const today = dayKey(now);
  const { segment, prize } = rollSpin(cryptoRandom());
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(user.id);
    let paid = state;
    if (payment === "free") {
      if ((state.spinFreeDay ?? "") === today) throw new Error("Free spin already claimed today. Come back tomorrow.");
      paid = claimFreeSpin(state, now);
    } else if (payment === "tickets") {
      if (state.tickets < SPIN_TICKET_COST) throw new Error("Not enough tickets for a spin. Claim your daily ticket or buy a ticket pack.");
      paid = spendTickets(state, SPIN_TICKET_COST);
    } else {
      if ((state.paidSpins ?? 0) < 1) throw new Error("No paid spins left. Buy a spin with TON first.");
      paid = spendPaidSpin(state);
    }
    let credited = paid;
    if (prize.currency === "FLNT") credited = creditBoxReward(credited, prize.amount, now);
    else if (prize.currency === "GRAM") credited = creditGramReward(credited, prize.amount, now);
    else credited = { ...credited, tickets: credited.tickets + prize.amount };
    const next = recordSpin(credited, now);
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: user.id,
      p_version: version,
      p_state: JSON.parse(JSON.stringify(next)),
    });
    if (error) throw new Error("Could not save your balance.");
    if (saved) {
      return {
        state: next,
        segment,
        label: prize.label,
        currency: prize.currency,
        amount: prize.amount,
        spinsToday: next.spinsToday ?? 0,
      };
    }
  }
  throw new Error("Balance changed. Please try again.");
}

/**
 * Grant a luck credit from a paid shop order (TON box open or spin credit).
 * Idempotent per order id via shopTicketsGranted. Called by verifyLuckOrder
 * after the TON payment is matched — never through lumi_deliver_ton_shop.
 */
export async function grantLuckCredit(
  playerId: number,
  orderId: string,
  reward: { box?: string; spin?: number; count?: number },
) {
  const { grantPaidBox } = await import("./mining");
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(playerId);
    if (state.shopTicketsGranted.includes(orderId)) return { state, granted: 0 };
    let next = { ...state, shopTicketsGranted: [...state.shopTicketsGranted, orderId] };
    let granted = 0;
    if (typeof reward.box === "string" && reward.box) {
      // Any tier can be a paid box now (wooden–mythic); bundles grant several.
      const count = typeof reward.count === "number" && reward.count > 0 ? Math.floor(reward.count) : 1;
      for (let i = 0; i < count; i++) next = grantPaidBox(next, reward.box as BoxTier);
      granted = count;
    } else if (typeof reward.spin === "number" && reward.spin > 0) {
      next = grantPaidSpins(next, reward.spin);
      granted = reward.spin;
    } else {
      throw new Error("This purchase does not grant a luck credit");
    }
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: playerId,
      p_version: version,
      p_state: JSON.parse(JSON.stringify(next)),
    });
    if (error) throw new Error("Could not save your luck credit.");
    if (saved) return { state: next, granted };
  }
  throw new Error("Balance changed. Please try again.");
}
