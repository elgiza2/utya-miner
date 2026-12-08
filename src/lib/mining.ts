/**
 * Core game economy. Players earn the in-game COIN (mining, tasks, referrals, gifts),
 * convert it to GRAM at live market prices, then withdraw GRAM. Pure functions so they can be tested.
 */

import type { BoxTier } from "./luckbox";
import { withdrawalWindow } from "./withdrawal-window";

export const COIN_SYMBOL = "FLNT";
/** Full name of the in-game coin. The app is Ducky; the coin is FLINT (FLNT). */
export const COIN_NAME = "FLINT";

export const SESSION_MS = 2 * 60 * 60 * 1000; // one mining session = 2h
export const FREE_SESSION_REWARD = 0.5; // COIN per free session (no server)
export const DAILY_FREE_CAP = 2.5; // COIN per day without servers

// Rewards are priced in USD and paid in COIN at the live price.
/** Free FLNT gift every player receives once (server-granted, in-app balance only). */
export const FREE_GIFT_FLNT = 100;
export const MIN_WELCOME_USD = 20;
export const DEFAULT_ACCOUNT_YEARS = 4;
export const WELCOME_USD = 44; // Default 4-year account reward; actual reward scales by Telegram account age (> $20).
/** Flat FLNT paid per completed mission. The old $5-per-mission price
 * (TASK_USD) converted at the live coin price into ~1265 FLNT — over 500
 * days of mining (0.5 FLNT per 2h session, 2.5/day cap) for one tap. All
 * six missions together pay 18 FLNT, about a week of mining. */
export const TASK_REWARD_FLNT = 3;
export const REFERRAL_USD = 7;

export const MIN_WITHDRAWAL = 150; // FLNT only; GRAM needs just a positive balance.
export const WITHDRAWAL_FEE = 0.5; // TON, paid by the user first
export const WITHDRAWAL_REFERRALS = 3; // friends to invite after paying the fee
export const WITHDRAWAL_ADS = 100; // link ads to watch after invites (or a server)

const TELEGRAM_ID_MILELUMIS: readonly [number, number][] = [
  [100_000_000, 12],
  [250_000_000, 11],
  [400_000_000, 10],
  [600_000_000, 9],
  [850_000_000, 8],
  [1_150_000_000, 7],
  [1_650_000_000, 6],
  [2_300_000_000, 5],
  [5_200_000_000, 4],
  [6_400_000_000, 3],
  [7_400_000_000, 2],
];

/** Estimate how many years a Telegram account has existed from its monotonically assigned user ID. */
export const estimateTelegramAccountYears = (telegramId?: number | null): number => {
  if (telegramId == null || !Number.isFinite(telegramId) || telegramId <= 0) return DEFAULT_ACCOUNT_YEARS;
  for (const [maxId, years] of TELEGRAM_ID_MILELUMIS) {
    if (telegramId <= maxId) return years;
  }
  return 1;
};

/** USD welcome reward based on Telegram account age; always strictly above $20. */
export const accountAgeRewardUsd = (years: number): number => {
  const clamped = Math.max(1, Math.min(12, Math.floor(Number.isFinite(years) ? years : DEFAULT_ACCOUNT_YEARS)));
  return MIN_WELCOME_USD + clamped * 6;
};
export const SERVER_REWARD_PER_TON = 0.5;
const NFTS: readonly [string, string, number][] = [
  ["Royal Tiger", "Common", 1], ["Cool Tiger", "Common", 3], ["DJ Tiger", "Uncommon", 5],
  ["Astro Tiger", "Uncommon", 8], ["Blossom Tiger", "Rare", 12], ["Pirate Tiger", "Rare", 18],
  ["Wizard Tiger", "Epic", 25], ["Cyber Tiger", "Epic", 35], ["Prism Tiger", "Legendary", 50],
];
export const SERVER_COUNT = NFTS.length;
/** The 9 Tiger NFTs. Ids keep the old `server-N` form so earlier purchases still count. */
export const SERVERS = NFTS.map(([name, rarity, priceTon], index) => ({
  id: `server-${index + 1}`,
  name,
  rarity,
  priceTon,
  imageIndex: index,
  sessionReward: priceTon * SERVER_REWARD_PER_TON,
}));
export interface ServerPurchase { serverId: string; submittedAt: number; boc: string }

/**
 * A withdrawal request recorded server-side. There is NO automatic payout:
 * the balance is deducted when the request is recorded and the Ducky team
 * pays it manually after review. `status` stays "pending" until a human
 * (or a future payout system) marks it paid — the UI must never promise an
 * instant payout.
 */
export interface WithdrawalRequest {
  id: string;
  asset: typeof COIN_SYMBOL | "GRAM";
  amount: number;
  address: string;
  status: "pending";
  createdAt: number;
}

export interface MiningState {
  boostUntil?: number;
  extraAttempts?: number;
  attemptsUsed?: number;
  attemptsDay?: string;
  coins: number; // in-game COIN balance
  gram: number; // converted GRAM balance (withdrawable)
  sessionStartedAt: number | null;
  minedToday: number;
  minedDay: string; // YYYY-MM-DD the minedToday counter belongs to
  referrals: number;
  adsWatched: number;
  completedTasks: string[];
  welcomeClaimed: boolean;
  welcomeIntroSeen: boolean;
  accountYears: number | null;
  welcomeUsd: number | null;
  feePaid: boolean;
  gamesEarnedToday: number;
  gamesDay: string;
  // Tickets & luck boxes (replaces arcade game rewards).
  tickets: number;
  ticketsDay: string; // YYYY-MM-DD the daily free ticket belongs to
  boxesOpenedToday: number;
  boxesDay: string; // YYYY-MM-DD the boxesOpenedToday/boxesEarnedToday counters belong to
  boxesEarnedToday: number;
  gramEarnedToday: number; // GRAM won from luck boxes/spins today (capped)
  gramDay: string; // YYYY-MM-DD the gramEarnedToday counter belongs to
  spinsToday: number; // lucky spins done today
  spinsDay: string; // YYYY-MM-DD the spinsToday counter belongs to
  spinFreeDay: string; // YYYY-MM-DD the free daily spin was claimed ("" = never)
  paidSpins: number; // spin credits bought with TON
  paidBoxes: Partial<Record<BoxTier, number>>; // TON box credits by tier
  shopTicketsGranted: string[]; // order ids already converted to tickets/luck credits
  serverPurchases: ServerPurchase[]; // Local wallet submissions, NOT chain-verified payout entitlements.
  withdrawals: WithdrawalRequest[]; // recorded withdrawal requests (pending manual payout)
}

export const initialMiningState = (now = Date.now()): MiningState => ({
  coins: 0,
  gram: 0,
  sessionStartedAt: null,
  minedToday: 0,
  minedDay: dayKey(now),
  referrals: 0,
  adsWatched: 0,
  completedTasks: [],
  welcomeClaimed: false,
  welcomeIntroSeen: false,
  accountYears: null,
  welcomeUsd: null,
  feePaid: false,
  gamesEarnedToday: 0,
  gamesDay: dayKey(now),
  tickets: 0,
  ticketsDay: dayKey(now),
  boxesOpenedToday: 0,
  boxesDay: dayKey(now),
  boxesEarnedToday: 0,
  gramEarnedToday: 0,
  gramDay: dayKey(now),
  spinsToday: 0,
  spinsDay: dayKey(now),
  spinFreeDay: "",
  paidSpins: 0,
  paidBoxes: {},
  shopTicketsGranted: [],
  serverPurchases: [],
  withdrawals: [],
});

export const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);

/** USD value → COIN amount at the live COIN price (4 decimals). */
export const usdToCoins = (usd: number, coinUsd: number | null) =>
  coinUsd && coinUsd > 0 ? Math.floor((usd / coinUsd) * 1e4) / 1e4 : 0;

/** COIN → GRAM at live prices of both. */
export const coinsToGram = (coins: number, coinUsd: number | null, gramUsd: number | null) =>
  coinUsd && gramUsd && coinUsd > 0 && gramUsd > 0 ? Math.floor(((coins * coinUsd) / gramUsd) * 1e6) / 1e6 : 0;

/** Smallest GRAM amount a convert may credit. Below this the convert is a
 * no-op — the UI disables the button and says so instead of silently
 * closing the sheet. */
export const MIN_CONVERT_RECEIVE_GRAM = 0.001;

/** Reward available for the next session, limited by what's left of today's cap. */
export const nextSessionReward = (state: MiningState, now = Date.now()) => {
  const today = state.minedDay === dayKey(now) ? state.minedToday : 0;
  const boost = serverSessionReward(state);
  return Math.max(0, Math.min(FREE_SESSION_REWARD * ((state.boostUntil ?? 0) > now ? 2 : 1) + boost, DAILY_FREE_CAP + boost * 12 - today));
};

export const serverSessionReward = (state: MiningState) =>
  state.serverPurchases.reduce((total, purchase) => total + (SERVERS.find((s) => s.id === purchase.serverId)?.sessionReward ?? 0), 0);
export const dailyMiningCap = (state: MiningState) => DAILY_FREE_CAP + serverSessionReward(state) * 12;
export const recordServerPurchase = (state: MiningState, purchase: ServerPurchase): MiningState => {
  if (!SERVERS.some((s) => s.id === purchase.serverId) || !purchase.boc || state.serverPurchases.some((p) => p.serverId === purchase.serverId || p.boc === purchase.boc)) return state;
  return { ...state, serverPurchases: [...state.serverPurchases, purchase] };
};

export const sessionProgress = (state: MiningState, now = Date.now()) => {
  if (state.sessionStartedAt == null) return 0;
  return Math.min(1, Math.max(0, (now - state.sessionStartedAt) / SESSION_MS));
};

export const startSession = (state: MiningState, now = Date.now()): MiningState => {
  if (state.sessionStartedAt != null || nextSessionReward(state, now) <= 0) return state;
  return { ...state, sessionStartedAt: now };
};

export const claimSession = (state: MiningState, now = Date.now()): MiningState => {
  if (state.sessionStartedAt == null || sessionProgress(state, now) < 1) return state;
  const sameDay = state.minedDay === dayKey(now);
  const reward = nextSessionReward(state, now);
  return {
    ...state,
    coins: round(state.coins + reward),
    sessionStartedAt: null,
    minedToday: round((sameDay ? state.minedToday : 0) + reward),
    minedDay: dayKey(now),
  };
};

export const claimWelcome = (state: MiningState, coins: number): MiningState =>
  state.welcomeClaimed || coins <= 0
    ? state
    : { ...state, welcomeClaimed: true, coins: round(state.coins + coins) };

/** Wait for a real price before automatically crediting the age-based welcome balance once. */
export const creditWelcomeBalance = (
  state: MiningState,
  coinUsd: number | null,
  telegramId?: number | null,
): MiningState => {
  const years = state.accountYears ?? estimateTelegramAccountYears(telegramId);
  const usd = state.welcomeUsd ?? accountAgeRewardUsd(years);
  const credited = claimWelcome(state, usdToCoins(usd, coinUsd));
  if (credited === state && state.accountYears === years && state.welcomeUsd === usd) return state;
  return { ...credited, accountYears: years, welcomeUsd: usd };
};

export const completeTask = (state: MiningState, taskId: string, coins: number): MiningState => {
  if (state.completedTasks.includes(taskId) || coins <= 0) return state;
  return {
    ...state,
    coins: round(state.coins + coins),
    completedTasks: [...state.completedTasks, taskId],
  };
};

/** Converts `amount` COIN into GRAM at the given prices. */
export const convertCoins = (
  state: MiningState,
  amount: number,
  coinUsd: number | null,
  gramUsd: number | null,
): MiningState => {
  const coins = Math.min(amount, state.coins);
  const gram = coinsToGram(coins, coinUsd, gramUsd);
  if (coins <= 0 || gram <= 0) return state;
  return { ...state, coins: round(state.coins - coins), gram: round(state.gram + gram) };
};

export type WithdrawalStep = "fee" | "nft" | "ads" | "balance" | "ready";

export interface WithdrawalCheck {
  balanceOk: boolean;
  feePaid: boolean;
  nftOk: boolean;
  /** Pay first, then own an NFT, invite friends next; a positive balance is required, with no minimum or time window. */
  nextStep: WithdrawalStep;
  allowed: boolean;
}

export const checkWithdrawal = (input: {
  balance: number; // Selected currency amount, FLNT or GRAM
  asset?: typeof COIN_SYMBOL | "GRAM";
  feePaid: boolean;
  referrals: number; // Qualified referrals only: an invited friend counts once their account is verified.
  purchasedServer?: boolean;
  adsWatched?: number;
}): WithdrawalCheck => {
  const adsOk = (input.adsWatched ?? 0) >= WITHDRAWAL_ADS;
  const balanceOk = Number.isFinite(input.balance) && (input.asset === "GRAM" ? input.balance > 0 : input.balance >= MIN_WITHDRAWAL);
  // After the verification fee, owning an NFT is required before withdrawing.
  const nftOk = input.purchasedServer === true;
  const nextStep: WithdrawalStep = !input.feePaid
    ? "fee"
    : !nftOk
      ? "nft"
    : !adsOk
      ? "ads"
      : !balanceOk
        ? "balance"
        : "ready";
  return { balanceOk, feePaid: input.feePaid, nftOk, nextStep, allowed: nextStep === "ready" };
};

/** A TON wallet address is only a payout destination here — recording a
 * request never proves ownership of the wallet. Keep the check light: a
 * non-empty trimmed string of plausible length, no spaces. */
export const isPayoutAddress = (address: string) => {
  const trimmed = address.trim();
  return trimmed.length >= 40 && trimmed.length <= 128 && !/\s/.test(trimmed);
};

/**
 * Record a GRAM (or FLNT) withdrawal request. Returns the state unchanged
 * (same reference) when anything is wrong: window closed, a withdrawal
 * step unmet, bad amount/address, or an identical pending request already
 * exists for the asset. On success the amount is deducted from the balance
 * immediately — so the same funds can never be withdrawn twice — and the
 * request is stored as pending manual payout. No automatic payout exists.
 */
export const requestWithdrawal = (
  state: MiningState,
  input: { asset: typeof COIN_SYMBOL | "GRAM"; amount: number; address: string; now?: number },
): MiningState => {
  const now = input.now ?? Date.now();
  const balance = input.asset === "GRAM" ? state.gram : state.coins;
  const check = checkWithdrawal({
    balance: input.amount,
    asset: input.asset,
    feePaid: state.feePaid,
    referrals: state.referrals,
    purchasedServer: state.serverPurchases.length > 0,
    adsWatched: state.adsWatched,
  });
  const pending = (state.withdrawals ?? []).some(
    (w) => w.asset === input.asset && w.status === "pending",
  );
  if (
    !withdrawalWindow(now).open ||
    !check.allowed ||
    !Number.isFinite(input.amount) ||
    input.amount <= 0 ||
    input.amount > balance ||
    !isPayoutAddress(input.address)
  ) {
    return state;
  }
  if (pending) return state;
  const request: WithdrawalRequest = {
    id: `w-${now}-${input.asset}`,
    asset: input.asset,
    amount: round(input.amount),
    address: input.address.trim(),
    status: "pending",
    createdAt: now,
  };
  return {
    ...state,
    ...(input.asset === "GRAM"
      ? { gram: round(state.gram - request.amount) }
      : { coins: round(state.coins - request.amount) }),
    withdrawals: [...(state.withdrawals ?? []), request],
  };
};

// Tickets & luck boxes. Box FLNT rewards are capped per UTC day.
export const BOX_DAILY_CAP = 20;
/** GRAM won from luck boxes/spins is capped per UTC day (in-app balance only). */
export const GRAM_DAILY_CAP = 2;

/** One free ticket per day. A new day also resets the box/gram/spin counters. */
export const grantDailyTicket = (state: MiningState, now = Date.now()): MiningState => {
  const today = dayKey(now);
  if (state.ticketsDay === today) return state;
  return {
    ...state,
    tickets: state.tickets + 1,
    ticketsDay: today,
    boxesOpenedToday: 0,
    boxesEarnedToday: 0,
    boxesDay: today,
    gramEarnedToday: 0,
    gramDay: today,
    spinsToday: 0,
    spinsDay: today,
  };
};

/** Spend one ticket to open a luck box. Returns state unchanged when there are none. */
export const spendTicket = (state: MiningState): MiningState =>
  spendTickets(state, 1);

/** Spend `count` tickets. Returns state unchanged when there are not enough. */
export const spendTickets = (state: MiningState, count: number): MiningState =>
  state.tickets >= count ? { ...state, tickets: state.tickets - count } : state;

/** Credit a GRAM luck reward, up to the daily GRAM cap. In-app balance only. */
export const creditGramReward = (state: MiningState, amount: number, now = Date.now()): MiningState => {
  const sameDay = (state.gramDay ?? state.boxesDay) === dayKey(now);
  const earned = sameDay ? (state.gramEarnedToday ?? 0) : 0;
  const reward = Math.min(amount, Math.max(0, GRAM_DAILY_CAP - earned));
  if (reward <= 0) return state;
  return {
    ...state,
    gram: round(state.gram + reward),
    gramEarnedToday: round(earned + reward),
    gramDay: dayKey(now),
  };
};

/** TON box credits: how many paid opens of a TON tier the player owns. */
export const paidBoxCount = (state: MiningState, tier: BoxTier): number =>
  state.paidBoxes?.[tier] ?? 0;

/** Grant one paid open of a TON box tier (after verified TON payment). */
export const grantPaidBox = (state: MiningState, tier: BoxTier): MiningState => ({
  ...state,
  paidBoxes: { ...(state.paidBoxes ?? {}), [tier]: paidBoxCount(state, tier) + 1 },
});

/** Spend one paid open of a TON box tier. Unchanged when there are none. */
export const spendPaidBox = (state: MiningState, tier: BoxTier): MiningState =>
  paidBoxCount(state, tier) > 0
    ? { ...state, paidBoxes: { ...(state.paidBoxes ?? {}), [tier]: paidBoxCount(state, tier) - 1 } }
    : state;

/** Grant spin credits bought with TON. */
export const grantPaidSpins = (state: MiningState, count: number): MiningState => ({
  ...state,
  paidSpins: (state.paidSpins ?? 0) + count,
});

/** Spend one paid spin credit. Unchanged when there are none. */
export const spendPaidSpin = (state: MiningState): MiningState =>
  (state.paidSpins ?? 0) > 0 ? { ...state, paidSpins: (state.paidSpins ?? 0) - 1 } : state;

/** One free spin per day. Returns state unchanged when already claimed today. */
export const claimFreeSpin = (state: MiningState, now = Date.now()): MiningState => {
  const today = dayKey(now);
  if ((state.spinFreeDay ?? "") === today) return state;
  return { ...state, spinFreeDay: today };
};

/** Count one lucky spin, resetting the counter on a new day. */
export const recordSpin = (state: MiningState, now = Date.now()): MiningState => {
  const sameDay = (state.spinsDay ?? state.boxesDay) === dayKey(now);
  return {
    ...state,
    spinsToday: (sameDay ? (state.spinsToday ?? 0) : 0) + 1,
    spinsDay: dayKey(now),
  };
};

/** Credit a box reward in FLNT, up to the daily cap. Mirrors creditGameScore. */
export const creditBoxReward = (state: MiningState, amount: number, now = Date.now()): MiningState => {
  const sameDay = state.boxesDay === dayKey(now);
  const earned = sameDay ? state.boxesEarnedToday : 0;
  const reward = Math.min(amount, Math.max(0, BOX_DAILY_CAP - earned));
  if (reward <= 0) return state;
  return {
    ...state,
    coins: round(state.coins + reward),
    boxesEarnedToday: round(earned + reward),
    boxesOpenedToday: sameDay ? state.boxesOpenedToday : 0,
    boxesDay: dayKey(now),
  };
};

/** Count one opened box, resetting the counter on a new day. */
export const recordBoxOpened = (state: MiningState, now = Date.now()): MiningState => {
  const sameDay = state.boxesDay === dayKey(now);
  return {
    ...state,
    boxesOpenedToday: (sameDay ? state.boxesOpenedToday : 0) + 1,
    boxesDay: dayKey(now),
  };
};

// Mini games pay FLNT from their final score, up to a daily cap.
export const GAME_DAILY_CAP = 5;
export const GAME_RATES = { flight: 0.05, g2048: 0.001, drop: 0.005, memory: 0.005 } as const;
export type GameId = keyof typeof GAME_RATES;
export const gameRewardFor = (game: GameId, score: number) =>
  Number.isFinite(score) && score > 0 ? Math.floor(score * GAME_RATES[game] * 1e4) / 1e4 : 0;
export const creditGameScore = (state: MiningState, game: GameId, score: number, now = Date.now()): MiningState => {
  const earned = state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  const reward = Math.min(gameRewardFor(game, score), Math.max(0, GAME_DAILY_CAP - earned));
  if (reward <= 0) return state;
  return { ...state, coins: round(state.coins + reward), gamesEarnedToday: round(earned + reward), gamesDay: dayKey(now) };
};

const round = (n: number) => Math.round(n * 1e9) / 1e9;