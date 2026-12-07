/**
 * Luck boxes. Tickets open boxes; boxes pay FLNT. All amounts are FLNT and
 * capped per day by BOX_DAILY_CAP (see mining.ts). The roll and the credit
 * happen only on the server (luckbox.server.ts) — never trust a client roll.
 */

export type BoxTier = "bronze" | "silver" | "gold";
export type BoxRarity = "Common" | "Rare" | "Epic" | "Legendary";

export interface BoxRoll {
  tier: BoxTier;
  rarity: BoxRarity;
  amount: number; // FLNT
}

export interface BoxTierInfo {
  tier: BoxTier;
  name: string;
  cost: number; // tickets
  tagline: string;
  /** [min, max] FLNT per rarity, in Common / Rare / Epic / Legendary order. */
  ranges: Record<BoxRarity, readonly [number, number]>;
}

/** Ticket cost per box tier. */
export const BOX_COSTS: Record<BoxTier, number> = { bronze: 1, silver: 3, gold: 5 };

export const boxCost = (tier: BoxTier): number => BOX_COSTS[tier];

export const BOX_TIERS: BoxTierInfo[] = [
  {
    tier: "bronze",
    name: "Bronze Box",
    cost: 1,
    tagline: "A quick spin for a small win.",
    ranges: { Common: [1, 3], Rare: [4, 8], Epic: [9, 15], Legendary: [16, 30] },
  },
  {
    tier: "silver",
    name: "Silver Box",
    cost: 3,
    tagline: "Three tickets, a much bigger prize.",
    ranges: { Common: [3, 8], Rare: [9, 18], Epic: [19, 35], Legendary: [36, 70] },
  },
  {
    tier: "gold",
    name: "Gold Box",
    cost: 5,
    tagline: "The big one. Up to 200 FLNT inside.",
    ranges: { Common: [8, 20], Rare: [21, 45], Epic: [46, 90], Legendary: [91, 200] },
  },
];

export const boxTierInfo = (tier: BoxTier): BoxTierInfo => BOX_TIERS.find((t) => t.tier === tier) ?? BOX_TIERS[0]!;

/** Rarity odds. Common 55% / Rare 30% / Epic 12% / Legendary 3%. */
export const BOX_ODDS: { rarity: BoxRarity; chance: number }[] = [
  { rarity: "Common", chance: 55 },
  { rarity: "Rare", chance: 30 },
  { rarity: "Epic", chance: 12 },
  { rarity: "Legendary", chance: 3 },
];

/**
 * Roll one box from a single uniform random in [0, 1).
 * The rarity band is picked first; the amount is then spread evenly across
 * that rarity's range using the position inside the band, so the roll is
 * fully deterministic from one input (and easy to test at the boundaries).
 */
export const rollBox = (tier: BoxTier, random01: number): BoxRoll => {
  if (!Number.isFinite(random01) || random01 < 0 || random01 >= 1) {
    throw new Error("Invalid random value");
  }
  const info = boxTierInfo(tier);
  const rarity: BoxRarity =
    random01 < 0.55 ? "Common" : random01 < 0.85 ? "Rare" : random01 < 0.97 ? "Epic" : "Legendary";
  const bandStart = rarity === "Common" ? 0 : rarity === "Rare" ? 0.55 : rarity === "Epic" ? 0.85 : 0.97;
  const bandWidth = rarity === "Common" ? 0.55 : rarity === "Rare" ? 0.3 : rarity === "Epic" ? 0.12 : 0.03;
  const [min, max] = info.ranges[rarity];
  const position = (random01 - bandStart) / bandWidth;
  const amount = min + Math.floor(position * (max - min + 1));
  return { tier, rarity, amount };
};
