/**
 * Luck boxes and the lucky spin. Tickets open boxes; boxes pay FLNT or GRAM.
 * All amounts are in-app balances only — never an on-chain payout promise.
 * The roll and the credit happen only on the server (luckbox.server.ts) —
 * never trust a client roll.
 */

export type BoxTier = "wooden" | "bronze" | "silver" | "gold" | "diamond" | "mythic";
export type BoxRarity = "Common" | "Rare" | "Epic" | "Legendary";
export type PrizeCurrency = "FLNT" | "GRAM";

export interface BoxRoll {
  tier: BoxTier;
  rarity: BoxRarity;
  currency: PrizeCurrency;
  amount: number;
}

export interface BoxTierInfo {
  tier: BoxTier;
  name: string;
  /** Ticket cost; 0 when the box can only be bought with TON. */
  cost: number; // tickets
  /** TON price — every box can be bought with TON, or opened with tickets. */
  ton: number; // TON
  tagline: string;
  /** [min, max] FLNT per rarity, in Common / Rare / Epic / Legendary order. */
  ranges: Record<BoxRarity, readonly [number, number]>;
  /** [min, max] GRAM per rarity — GRAM is the rarer prize (30% of rolls). */
  gramRanges: Record<BoxRarity, readonly [number, number]>;
}

/** Ticket cost per box tier (0 = this tier is bought with TON only, never tickets). */
export const BOX_COSTS: Record<BoxTier, number> = {
  wooden: 1,
  bronze: 1,
  silver: 3,
  gold: 5,
  diamond: 0,
  mythic: 0,
};

/**
 * TON price per box tier — every box is buyable with TON. The ladder follows
 * prize size and is strictly increasing: wooden 0.02 / bronze 0.04 /
 * silver 0.08 / gold 0.15 / diamond 0.2 / mythic 0.5. Ticket costs are
 * unchanged; at open time the player chooses tickets OR TON.
 */
export const BOX_TON_COSTS: Record<BoxTier, number> = {
  wooden: 0.02,
  bronze: 0.04,
  silver: 0.08,
  gold: 0.15,
  diamond: 0.2,
  mythic: 0.5,
};

export const boxCost = (tier: BoxTier): number => BOX_COSTS[tier];
export const boxTonCost = (tier: BoxTier): number => BOX_TON_COSTS[tier];
/** True when the box can be bought with TON (every tier now). */
export const isTonBox = (tier: BoxTier): boolean => BOX_TON_COSTS[tier] > 0;
/** True when the box can ONLY be opened with TON (no ticket price). */
export const isTonOnlyBox = (tier: BoxTier): boolean => BOX_COSTS[tier] === 0;

export const BOX_TIERS: BoxTierInfo[] = [
  {
    tier: "wooden",
    name: "Wooden Box",
    cost: 1,
    ton: 0.02,
    tagline: "A humble start. 1 ticket or 0.02 TON.",
    ranges: { Common: [1, 2], Rare: [2, 4], Epic: [5, 8], Legendary: [9, 15] },
    gramRanges: { Common: [0.01, 0.02], Rare: [0.02, 0.04], Epic: [0.05, 0.08], Legendary: [0.09, 0.15] },
  },
  {
    tier: "bronze",
    name: "Bronze Box",
    cost: 1,
    ton: 0.04,
    tagline: "A quick spin for a small win. 1 ticket or 0.04 TON.",
    ranges: { Common: [1, 3], Rare: [4, 8], Epic: [9, 15], Legendary: [16, 30] },
    gramRanges: { Common: [0.01, 0.03], Rare: [0.04, 0.08], Epic: [0.09, 0.15], Legendary: [0.16, 0.3] },
  },
  {
    tier: "silver",
    name: "Silver Box",
    cost: 3,
    ton: 0.08,
    tagline: "Three tickets, a much bigger prize. Or 0.08 TON.",
    ranges: { Common: [3, 8], Rare: [9, 18], Epic: [19, 35], Legendary: [36, 70] },
    gramRanges: { Common: [0.03, 0.08], Rare: [0.09, 0.18], Epic: [0.19, 0.35], Legendary: [0.36, 0.7] },
  },
  {
    tier: "gold",
    name: "Gold Box",
    cost: 5,
    ton: 0.15,
    tagline: "The big one. Up to 200 FLNT inside. 5 tickets or 0.15 TON.",
    ranges: { Common: [8, 20], Rare: [21, 45], Epic: [46, 90], Legendary: [91, 200] },
    gramRanges: { Common: [0.08, 0.2], Rare: [0.21, 0.45], Epic: [0.46, 0.9], Legendary: [0.91, 2] },
  },
  {
    tier: "diamond",
    name: "Diamond Box",
    cost: 0,
    ton: 0.2,
    tagline: "Paid with TON. Up to 300 FLNT or 3 GRAM inside.",
    ranges: { Common: [15, 35], Rare: [36, 70], Epic: [71, 130], Legendary: [131, 300] },
    gramRanges: { Common: [0.15, 0.35], Rare: [0.36, 0.7], Epic: [0.71, 1.3], Legendary: [1.31, 3] },
  },
  {
    tier: "mythic",
    name: "Mythic Box",
    cost: 0,
    ton: 0.5,
    tagline: "The rarest box. Up to 500 FLNT or 5 GRAM inside.",
    ranges: { Common: [30, 60], Rare: [61, 120], Epic: [121, 220], Legendary: [221, 500] },
    gramRanges: { Common: [0.3, 0.6], Rare: [0.61, 1.2], Epic: [1.21, 2.2], Legendary: [2.21, 5] },
  },
];

export const boxTierInfo = (tier: BoxTier): BoxTierInfo => BOX_TIERS.find((t) => t.tier === tier) ?? BOX_TIERS[1]!;

/** Rarity odds. Common 55% / Rare 30% / Epic 12% / Legendary 3%. */
export const BOX_ODDS: { rarity: BoxRarity; chance: number }[] = [
  { rarity: "Common", chance: 55 },
  { rarity: "Rare", chance: 30 },
  { rarity: "Epic", chance: 12 },
  { rarity: "Legendary", chance: 3 },
];

/** Prize currency split: 70% FLNT, 30% GRAM. */
export const FLNT_PRIZE_CHANCE = 0.7;

/**
 * Roll one box from a uniform random in [0, 1) for the rarity band and a
 * second one for the prize currency (FLNT 70% / GRAM 30%). The amount is
 * spread evenly across that rarity's range using the position inside the
 * band, so the roll is fully deterministic from its inputs (and easy to
 * test at the boundaries). GRAM amounts use 2 decimals.
 */
export const rollBox = (tier: BoxTier, random01: number, currencyRandom = 0): BoxRoll => {
  if (!Number.isFinite(random01) || random01 < 0 || random01 >= 1) {
    throw new Error("Invalid random value");
  }
  if (!Number.isFinite(currencyRandom) || currencyRandom < 0 || currencyRandom >= 1) {
    throw new Error("Invalid random value");
  }
  const info = boxTierInfo(tier);
  const rarity: BoxRarity =
    random01 < 0.55 ? "Common" : random01 < 0.85 ? "Rare" : random01 < 0.97 ? "Epic" : "Legendary";
  const bandStart = rarity === "Common" ? 0 : rarity === "Rare" ? 0.55 : rarity === "Epic" ? 0.85 : 0.97;
  const bandWidth = rarity === "Common" ? 0.55 : rarity === "Rare" ? 0.3 : rarity === "Epic" ? 0.12 : 0.03;
  const position = (random01 - bandStart) / bandWidth;
  const currency: PrizeCurrency = currencyRandom < FLNT_PRIZE_CHANCE ? "FLNT" : "GRAM";
  const [min, max] = currency === "FLNT" ? info.ranges[rarity] : info.gramRanges[rarity];
  const raw = min + position * (max - min + (currency === "FLNT" ? 1 : 0));
  const amount = currency === "FLNT" ? Math.floor(raw) : Math.floor(raw * 100) / 100;
  return { tier, rarity, currency, amount };
};

/** Lucky spin. One wheel, eight segments — FLNT, GRAM and ticket prizes. */
export interface SpinSegment {
  label: string;
  currency: PrizeCurrency | "TICKET";
  amount: number;
}

export const SPIN_SEGMENTS: SpinSegment[] = [
  { label: "1 FLNT", currency: "FLNT", amount: 1 },
  { label: "3 FLNT", currency: "FLNT", amount: 3 },
  { label: "5 FLNT", currency: "FLNT", amount: 5 },
  { label: "10 FLNT", currency: "FLNT", amount: 10 },
  { label: "0.05 GRAM", currency: "GRAM", amount: 0.05 },
  { label: "0.1 GRAM", currency: "GRAM", amount: 0.1 },
  { label: "2 Tickets", currency: "TICKET", amount: 2 },
  { label: "0.5 GRAM", currency: "GRAM", amount: 0.5 },
];

/** A spin costs 2 tickets, or 0.1 TON when bought with a paid spin credit. */
export const SPIN_TICKET_COST = 2;
export const SPIN_TON_COST = 0.1;

/** Roll the wheel from a single uniform random in [0, 1): one of 8 equal segments. */
export const rollSpin = (random01: number): { segment: number; prize: SpinSegment } => {
  if (!Number.isFinite(random01) || random01 < 0 || random01 >= 1) {
    throw new Error("Invalid random value");
  }
  const segment = Math.min(SPIN_SEGMENTS.length - 1, Math.floor(random01 * SPIN_SEGMENTS.length));
  return { segment, prize: SPIN_SEGMENTS[segment]! };
};
