import { describe, expect, it } from "vitest";
import {
  BOX_COSTS,
  BOX_ODDS,
  BOX_TIERS,
  boxCost,
  rollBox,
  type BoxRarity,
  type BoxTier,
} from "./luckbox";
import {
  BOX_DAILY_CAP,
  creditBoxReward,
  grantDailyTicket,
  initialMiningState,
  recordBoxOpened,
  spendTicket,
} from "./mining";

describe("box costs", () => {
  it("charges 1 / 3 / 5 tickets for Bronze / Silver / Gold", () => {
    expect(boxCost("bronze")).toBe(1);
    expect(boxCost("silver")).toBe(3);
    expect(boxCost("gold")).toBe(5);
    expect(BOX_COSTS).toEqual({ bronze: 1, silver: 3, gold: 5 });
  });
});

describe("rarity odds", () => {
  it("adds up to 100% (55 / 30 / 12 / 3)", () => {
    expect(BOX_ODDS.map((o) => o.chance)).toEqual([55, 30, 12, 3]);
    expect(BOX_ODDS.reduce((sum, o) => sum + o.chance, 0)).toBe(100);
  });
});

describe("rollBox boundaries", () => {
  const cases: [BoxTier, number, BoxRarity, number][] = [
    // Band starts land on the range minimum.
    ["bronze", 0, "Common", 1],
    ["bronze", 0.55, "Rare", 4],
    ["bronze", 0.85, "Epic", 9],
    ["bronze", 0.97, "Legendary", 16],
    ["silver", 0, "Common", 3],
    ["silver", 0.55, "Rare", 9],
    ["silver", 0.85, "Epic", 19],
    ["silver", 0.97, "Legendary", 36],
    ["gold", 0, "Common", 8],
    ["gold", 0.55, "Rare", 21],
    ["gold", 0.85, "Epic", 46],
    ["gold", 0.97, "Legendary", 91],
    // Band ends land on the range maximum.
    ["bronze", 0.549999, "Common", 3],
    ["bronze", 0.849999, "Rare", 8],
    ["bronze", 0.969999, "Epic", 15],
    ["bronze", 0.999999, "Legendary", 30],
    ["silver", 0.999999, "Legendary", 70],
    ["gold", 0.999999, "Legendary", 200],
  ];
  for (const [tier, random, rarity, amount] of cases) {
    it(`${tier} @ ${random} -> ${rarity} ${amount} FLNT`, () => {
      expect(rollBox(tier, random)).toEqual({ tier, rarity, amount });
    });
  }

  it("rejects out-of-range random values", () => {
    expect(() => rollBox("bronze", -0.1)).toThrow("Invalid random value");
    expect(() => rollBox("bronze", 1)).toThrow("Invalid random value");
    expect(() => rollBox("bronze", Number.NaN)).toThrow("Invalid random value");
  });

  it("keeps every roll inside its tier range", () => {
    for (const tier of ["bronze", "silver", "gold"] as BoxTier[]) {
      for (let i = 0; i < 1000; i++) {
        const roll = rollBox(tier, i / 1000);
        const [min, max] = BOX_TIERS.find((t) => t.tier === tier)!.ranges[roll.rarity];
        expect(roll.amount).toBeGreaterThanOrEqual(min);
        expect(roll.amount).toBeLessThanOrEqual(max);
      }
    }
  });
});

describe("daily ticket", () => {
  it("grants one ticket on a new day and resets the box counters", () => {
    const yesterday = { ...initialMiningState(0), ticketsDay: "2026-12-06", boxesOpenedToday: 4, boxesEarnedToday: 12, boxesDay: "2026-12-06" };
    const next = grantDailyTicket(yesterday, Date.parse("2026-12-07T10:00:00Z"));
    expect(next.tickets).toBe(1);
    expect(next.ticketsDay).toBe("2026-12-07");
    expect(next.boxesOpenedToday).toBe(0);
    expect(next.boxesEarnedToday).toBe(0);
    expect(next.boxesDay).toBe("2026-12-07");
  });

  it("grants nothing twice on the same day", () => {
    const state = { ...initialMiningState(Date.parse("2026-12-07T10:00:00Z")), tickets: 2 };
    expect(grantDailyTicket(state, Date.parse("2026-12-07T18:00:00Z"))).toBe(state);
  });
});

describe("spendTicket", () => {
  it("decrements when tickets are available", () => {
    expect(spendTicket({ ...initialMiningState(0), tickets: 3 }).tickets).toBe(2);
  });
  it("does nothing at zero tickets", () => {
    const state = initialMiningState(0);
    expect(spendTicket(state)).toBe(state);
  });
});

describe("box reward cap", () => {
  it("caps box FLNT at 20 per day", () => {
    expect(BOX_DAILY_CAP).toBe(20);
    const state = { ...initialMiningState(Date.parse("2026-12-07T10:00:00Z")), boxesEarnedToday: 18, boxesDay: "2026-12-07" };
    const next = creditBoxReward(state, 10, Date.parse("2026-12-07T11:00:00Z"));
    expect(next.coins).toBe(2);
    expect(next.boxesEarnedToday).toBe(20);
  });

  it("credits nothing once the daily cap is reached", () => {
    const state = { ...initialMiningState(Date.parse("2026-12-07T10:00:00Z")), boxesEarnedToday: 20, boxesDay: "2026-12-07" };
    expect(creditBoxReward(state, 10, Date.parse("2026-12-07T11:00:00Z"))).toBe(state);
  });

  it("resets the cap on a new day", () => {
    const state = { ...initialMiningState(Date.parse("2026-12-06T10:00:00Z")), boxesEarnedToday: 20, boxesDay: "2026-12-06" };
    const next = creditBoxReward(state, 10, Date.parse("2026-12-07T10:00:00Z"));
    expect(next.coins).toBe(10);
    expect(next.boxesEarnedToday).toBe(10);
    expect(next.boxesDay).toBe("2026-12-07");
  });

  it("counts opened boxes and resets the count on a new day", () => {
    const state = { ...initialMiningState(Date.parse("2026-12-06T10:00:00Z")), boxesOpenedToday: 5, boxesDay: "2026-12-06" };
    const next = recordBoxOpened(state, Date.parse("2026-12-07T10:00:00Z"));
    expect(next.boxesOpenedToday).toBe(1);
    expect(next.boxesDay).toBe("2026-12-07");
  });
});
