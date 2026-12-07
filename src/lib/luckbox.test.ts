import { describe, expect, it } from "vitest";
import {
  BOX_COSTS,
  BOX_ODDS,
  BOX_TIERS,
  BOX_TON_COSTS,
  FLNT_PRIZE_CHANCE,
  SPIN_SEGMENTS,
  SPIN_TICKET_COST,
  SPIN_TON_COST,
  boxCost,
  boxTonCost,
  isTonBox,
  isTonOnlyBox,
  rollBox,
  rollSpin,
  type BoxRarity,
  type BoxTier,
} from "./luckbox";
import {
  BOX_DAILY_CAP,
  GRAM_DAILY_CAP,
  claimFreeSpin,
  creditBoxReward,
  creditGramReward,
  grantDailyTicket,
  grantPaidBox,
  grantPaidSpins,
  initialMiningState,
  paidBoxCount,
  recordBoxOpened,
  recordSpin,
  spendPaidBox,
  spendPaidSpin,
  spendTicket,
  spendTickets,
} from "./mining";

describe("box costs", () => {
  it("charges 1 / 1 / 3 / 5 tickets for Wooden / Bronze / Silver / Gold", () => {
    expect(boxCost("wooden")).toBe(1);
    expect(boxCost("bronze")).toBe(1);
    expect(boxCost("silver")).toBe(3);
    expect(boxCost("gold")).toBe(5);
    expect(BOX_COSTS).toEqual({ wooden: 1, bronze: 1, silver: 3, gold: 5, diamond: 0, mythic: 0 });
  });

  it("charges TON for every box on a ladder that rises with prize size", () => {
    expect(boxTonCost("wooden")).toBe(0.02);
    expect(boxTonCost("bronze")).toBe(0.04);
    expect(boxTonCost("silver")).toBe(0.08);
    expect(boxTonCost("gold")).toBe(0.15);
    expect(boxTonCost("diamond")).toBe(0.2);
    expect(boxTonCost("mythic")).toBe(0.5);
    expect(BOX_TON_COSTS).toEqual({ wooden: 0.02, bronze: 0.04, silver: 0.08, gold: 0.15, diamond: 0.2, mythic: 0.5 });
    // Strictly increasing with tier: a bigger prize always costs more TON.
    const ladder = (["wooden", "bronze", "silver", "gold", "diamond", "mythic"] as BoxTier[]).map(boxTonCost);
    for (let i = 1; i < ladder.length; i++) expect(ladder[i]).toBeGreaterThan(ladder[i - 1]!);
    for (const tier of ["wooden", "bronze", "silver", "gold", "diamond", "mythic"] as BoxTier[]) {
      expect(isTonBox(tier)).toBe(true);
    }
    expect(BOX_TIERS).toHaveLength(6);
    expect(BOX_TIERS.every((t) => t.ton === boxTonCost(t.tier) && t.cost === boxCost(t.tier))).toBe(true);
  });

  it("marks only Diamond / Mythic as TON-only (no ticket price)", () => {
    expect(isTonOnlyBox("diamond")).toBe(true);
    expect(isTonOnlyBox("mythic")).toBe(true);
    expect(isTonOnlyBox("gold")).toBe(false);
    expect(isTonOnlyBox("wooden")).toBe(false);
  });
});

describe("rarity odds", () => {
  it("adds up to 100% (55 / 30 / 12 / 3)", () => {
    expect(BOX_ODDS.map((o) => o.chance)).toEqual([55, 30, 12, 3]);
    expect(BOX_ODDS.reduce((sum, o) => sum + o.chance, 0)).toBe(100);
  });

  it("pays FLNT 70% of the time and GRAM 30%", () => {
    expect(FLNT_PRIZE_CHANCE).toBe(0.7);
  });
});

describe("rollBox boundaries", () => {
  const cases: [BoxTier, number, BoxRarity, number][] = [
    // Band starts land on the range minimum (FLNT by default).
    ["wooden", 0, "Common", 1],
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
    ["diamond", 0, "Common", 15],
    ["diamond", 0.97, "Legendary", 131],
    ["mythic", 0, "Common", 30],
    ["mythic", 0.97, "Legendary", 221],
    // Band ends land on the range maximum.
    ["bronze", 0.549999, "Common", 3],
    ["bronze", 0.849999, "Rare", 8],
    ["bronze", 0.969999, "Epic", 15],
    ["bronze", 0.999999, "Legendary", 30],
    ["silver", 0.999999, "Legendary", 70],
    ["gold", 0.999999, "Legendary", 200],
    ["diamond", 0.999999, "Legendary", 300],
    ["mythic", 0.999999, "Legendary", 500],
  ];
  for (const [tier, random, rarity, amount] of cases) {
    it(`${tier} @ ${random} -> ${rarity} ${amount} FLNT`, () => {
      expect(rollBox(tier, random)).toEqual({ tier, rarity, currency: "FLNT", amount });
    });
  }

  it("rolls GRAM prizes with the gram ranges when the currency random is high", () => {
    expect(rollBox("bronze", 0, 0.9)).toEqual({ tier: "bronze", rarity: "Common", currency: "GRAM", amount: 0.01 });
    expect(rollBox("bronze", 0.97, 0.9)).toEqual({ tier: "bronze", rarity: "Legendary", currency: "GRAM", amount: 0.16 });
    expect(rollBox("gold", 0.999999, 0.9)).toEqual({ tier: "gold", rarity: "Legendary", currency: "GRAM", amount: 1.99 });
    expect(rollBox("mythic", 0.999999, 0.9)).toEqual({ tier: "mythic", rarity: "Legendary", currency: "GRAM", amount: 4.99 });
    // 0.69 is still FLNT, 0.7 flips to GRAM.
    expect(rollBox("bronze", 0, 0.69).currency).toBe("FLNT");
    expect(rollBox("bronze", 0, 0.7).currency).toBe("GRAM");
  });

  it("rejects out-of-range random values", () => {
    expect(() => rollBox("bronze", -0.1)).toThrow("Invalid random value");
    expect(() => rollBox("bronze", 1)).toThrow("Invalid random value");
    expect(() => rollBox("bronze", Number.NaN)).toThrow("Invalid random value");
    expect(() => rollBox("bronze", 0, 1)).toThrow("Invalid random value");
  });

  it("keeps every roll inside its tier range for both currencies", () => {
    for (const tier of ["wooden", "bronze", "silver", "gold", "diamond", "mythic"] as BoxTier[]) {
      const info = BOX_TIERS.find((t) => t.tier === tier)!;
      for (let i = 0; i < 1000; i++) {
        const flnt = rollBox(tier, i / 1000, 0);
        const [min, max] = info.ranges[flnt.rarity];
        expect(flnt.amount).toBeGreaterThanOrEqual(min);
        expect(flnt.amount).toBeLessThanOrEqual(max);
        const gram = rollBox(tier, i / 1000, 0.9);
        const [gmin, gmax] = info.gramRanges[gram.rarity];
        expect(gram.amount).toBeGreaterThanOrEqual(gmin);
        expect(gram.amount).toBeLessThanOrEqual(gmax);
      }
    }
  });
});

describe("lucky spin", () => {
  it("has 8 segments with FLNT, GRAM and ticket prizes", () => {
    expect(SPIN_SEGMENTS).toHaveLength(8);
    expect(SPIN_SEGMENTS.map((s) => s.label)).toEqual([
      "1 FLNT", "3 FLNT", "5 FLNT", "10 FLNT", "0.05 GRAM", "0.1 GRAM", "2 Tickets", "0.5 GRAM",
    ]);
    expect(SPIN_TICKET_COST).toBe(2);
    expect(SPIN_TON_COST).toBe(0.1);
  });

  it("picks one segment per eighth of the random range", () => {
    expect(rollSpin(0)).toEqual({ segment: 0, prize: SPIN_SEGMENTS[0] });
    expect(rollSpin(0.125)).toEqual({ segment: 1, prize: SPIN_SEGMENTS[1] });
    expect(rollSpin(0.5)).toEqual({ segment: 4, prize: SPIN_SEGMENTS[4] });
    expect(rollSpin(0.999)).toEqual({ segment: 7, prize: SPIN_SEGMENTS[7] });
  });

  it("rejects out-of-range random values", () => {
    expect(() => rollSpin(-0.1)).toThrow("Invalid random value");
    expect(() => rollSpin(1)).toThrow("Invalid random value");
  });
});

describe("daily ticket", () => {
  it("grants one ticket on a new day and resets the box counters", () => {
    const yesterday = { ...initialMiningState(0), ticketsDay: "2026-12-06", boxesOpenedToday: 4, boxesEarnedToday: 12, boxesDay: "2026-12-06", gramEarnedToday: 1.5, gramDay: "2026-12-06", spinsToday: 3, spinsDay: "2026-12-06" };
    const next = grantDailyTicket(yesterday, Date.parse("2026-12-07T10:00:00Z"));
    expect(next.tickets).toBe(1);
    expect(next.ticketsDay).toBe("2026-12-07");
    expect(next.boxesOpenedToday).toBe(0);
    expect(next.boxesEarnedToday).toBe(0);
    expect(next.boxesDay).toBe("2026-12-07");
    expect(next.gramEarnedToday).toBe(0);
    expect(next.spinsToday).toBe(0);
  });

  it("grants nothing twice on the same day", () => {
    const state = { ...initialMiningState(Date.parse("2026-12-07T10:00:00Z")), tickets: 2 };
    expect(grantDailyTicket(state, Date.parse("2026-12-07T18:00:00Z"))).toBe(state);
  });
});

describe("spendTickets", () => {
  it("decrements by the count when tickets are available", () => {
    expect(spendTickets({ ...initialMiningState(0), tickets: 3 }, 2).tickets).toBe(1);
  });
  it("does nothing when there are not enough tickets", () => {
    const state = { ...initialMiningState(0), tickets: 1 };
    expect(spendTickets(state, 2)).toBe(state);
  });
  it("spendTicket still spends exactly one", () => {
    const state = { ...initialMiningState(0), tickets: 3 };
    expect(spendTicket(state).tickets).toBe(2);
    const empty = initialMiningState(0);
    expect(spendTicket(empty)).toBe(empty);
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

describe("GRAM reward cap", () => {
  it("caps GRAM luck rewards at 2 per day", () => {
    expect(GRAM_DAILY_CAP).toBe(2);
    const state = { ...initialMiningState(Date.parse("2026-12-07T10:00:00Z")), gramEarnedToday: 1.5, gramDay: "2026-12-07" };
    const next = creditGramReward(state, 1, Date.parse("2026-12-07T11:00:00Z"));
    expect(next.gram).toBe(0.5);
    expect(next.gramEarnedToday).toBe(2);
  });

  it("credits nothing once the GRAM cap is reached and resets on a new day", () => {
    const capped = { ...initialMiningState(Date.parse("2026-12-07T10:00:00Z")), gramEarnedToday: 2, gramDay: "2026-12-07" };
    expect(creditGramReward(capped, 1, Date.parse("2026-12-07T11:00:00Z"))).toBe(capped);
    const yesterday = { ...initialMiningState(Date.parse("2026-12-06T10:00:00Z")), gramEarnedToday: 2, gramDay: "2026-12-06" };
    const next = creditGramReward(yesterday, 1, Date.parse("2026-12-07T10:00:00Z"));
    expect(next.gram).toBe(1);
    expect(next.gramEarnedToday).toBe(1);
  });
});

describe("paid boxes and spins", () => {
  it("grants and spends TON box credits per tier", () => {
    const state = initialMiningState(0);
    expect(paidBoxCount(state, "diamond")).toBe(0);
    const granted = grantPaidBox(state, "diamond");
    expect(paidBoxCount(granted, "diamond")).toBe(1);
    expect(paidBoxCount(granted, "mythic")).toBe(0);
    const spent = spendPaidBox(granted, "diamond");
    expect(paidBoxCount(spent, "diamond")).toBe(0);
    expect(spendPaidBox(state, "diamond")).toBe(state);
  });

  it("grants and spends paid spin credits", () => {
    const state = grantPaidSpins(initialMiningState(0), 2);
    expect(state.paidSpins).toBe(2);
    expect(spendPaidSpin(state).paidSpins).toBe(1);
    const empty = initialMiningState(0);
    expect(spendPaidSpin(empty)).toBe(empty);
  });

  it("allows one free spin per day", () => {
    const now = Date.parse("2026-12-07T10:00:00Z");
    const state = initialMiningState(now);
    const claimed = claimFreeSpin(state, now);
    expect(claimed.spinFreeDay).toBe("2026-12-07");
    expect(claimFreeSpin(claimed, now)).toBe(claimed);
  });

  it("counts spins and resets the count on a new day", () => {
    const state = { ...initialMiningState(Date.parse("2026-12-06T10:00:00Z")), spinsToday: 5, spinsDay: "2026-12-06" };
    const next = recordSpin(state, Date.parse("2026-12-07T10:00:00Z"));
    expect(next.spinsToday).toBe(1);
    expect(next.spinsDay).toBe("2026-12-07");
  });
});
