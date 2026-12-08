import { describe, expect, it } from "vitest";
import {
  accountAgeRewardUsd,
  COIN_SYMBOL,
  checkWithdrawal,
  claimWelcome,
  creditWelcomeBalance,
  coinsToGram,
  convertCoins,
  estimateTelegramAccountYears,
  initialMiningState,
  isPayoutAddress,
  MIN_CONVERT_RECEIVE_GRAM,
  MIN_WITHDRAWAL,
  MIN_WELCOME_USD,
  REFERRAL_USD,
  requestWithdrawal,
  TASK_REWARD_FLNT,
  usdToCoins,
  WITHDRAWAL_FEE,
  WITHDRAWAL_REFERRALS,
  SERVERS,
  recordServerPurchase,
  nextSessionReward,
  serverSessionReward,
  creditGameScore,
  gameRewardFor,
} from "./mining";
import { WITHDRAWAL_OPEN_AT } from "./withdrawal-window";
import { PAYMENT_ADDRESS, feeComment, nftComment, serverPurchaseTx, withdrawalFeeTx } from "./payments";
import { decodeTonComment } from "./ton-payment";

const ready = { balance: 150, feePaid: true, referrals: 3, adsWatched: 100, purchasedServer: true };

describe("withdrawal rules", () => {
  it("uses FLNT as the coin symbol and retains withdrawal rules", () => {
    expect(COIN_SYMBOL).toBe("FLNT");
    expect(MIN_WITHDRAWAL).toBe(150);
    expect(checkWithdrawal({ ...ready, balance: 149.99 }).nextStep).toBe("balance");
    expect(checkWithdrawal({ ...ready, balance: 150 }).allowed).toBe(true);
    expect(checkWithdrawal({ ...ready, asset: "GRAM", balance: 0.5 }).allowed).toBe(true);
    expect(checkWithdrawal({ ...ready, asset: "GRAM", balance: 0 }).allowed).toBe(false);
    expect(WITHDRAWAL_REFERRALS).toBe(3);
  });

  it("charges exactly 0.5 TON for verification, with a matchable comment", () => {
    expect(WITHDRAWAL_FEE).toBe(0.5);
    const tx = withdrawalFeeTx(123);
    expect(tx.messages).toHaveLength(1);
    expect(tx.messages[0]?.address).toBe(PAYMENT_ADDRESS);
    expect(tx.messages[0]?.amount).toBe("500000000");
    expect(decodeTonComment(tx.messages[0]?.payload ?? "")).toBe(feeComment(123));
    expect(() => withdrawalFeeTx(0)).toThrow("Open Ducky from Telegram");
  });

  it("asks for the fee first", () => {
    expect(checkWithdrawal({ balance: 0, feePaid: false, referrals: 0 }).nextStep).toBe("fee");
  });

  it("requires buying an NFT after the verification fee", () => {
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 3, adsWatched: 100 }).nextStep,
    ).toBe("nft");
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 3, adsWatched: 100, purchasedServer: false }).allowed,
    ).toBe(false);
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 0, adsWatched: 0, purchasedServer: true }).nextStep,
    ).toBe("ads");
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 0, adsWatched: 100, purchasedServer: true }).allowed,
    ).toBe(true);
  });

  it("a purchased server does not replace the verification fee", () => {
    expect(
      checkWithdrawal({ balance: 150, feePaid: false, referrals: 0, purchasedServer: true }).nextStep,
    ).toBe("fee");
  });

  it.each(["FLNT", "GRAM"])("requires at least 150 %s after conditions", () => {
    expect(checkWithdrawal({ ...ready, balance: 149 }).allowed).toBe(false);
    expect(checkWithdrawal({ ...ready, balance: 150 }).allowed).toBe(true);
    expect(checkWithdrawal({ ...ready, balance: 0 }).allowed).toBe(false);
    expect(checkWithdrawal({ ...ready, balance: Number.NaN }).allowed).toBe(false);
  });
});

describe("ads condition", () => {
  it("requires the NFT before one hundred ads after the fee", () => {
    expect(checkWithdrawal({ ...ready, purchasedServer: false, adsWatched: 0 }).nextStep).toBe("nft");
    expect(checkWithdrawal({ ...ready, adsWatched: 1 }).nextStep).toBe("ads");
    expect(checkWithdrawal({ ...ready, feePaid: false, adsWatched: 0 }).nextStep).toBe("fee");
  });
});

describe("purchased servers", () => {
  it("offers exactly nine NFTs starting at 1 TON", () => {
    expect(SERVERS).toHaveLength(9);
    expect(SERVERS[0]?.priceTon).toBe(1);
    expect(SERVERS[0]?.name).toBe("Royal Tiger");
    expect(SERVERS[1]?.priceTon).toBe(3);
  });
  it("adds 0.5 FLNT per TON per two-hour session", () => {
    const first = recordServerPurchase(initialMiningState(0), {
      serverId: "server-1",
      boc: "wallet-result-1",
      submittedAt: 0,
    });
    expect(serverSessionReward(first)).toBe(0.5);
    expect(nextSessionReward(first, 0)).toBe(1);
    const second = recordServerPurchase(initialMiningState(0), {
      serverId: "server-2",
      boc: "wallet-result-2",
      submittedAt: 0,
    });
    expect(serverSessionReward(second)).toBe(1.5);
  });
  it("sends exactly 1 TON to the payment address for the first server, with a matchable comment", () => {
    const tx = serverPurchaseTx("server-1", 123);
    expect(tx.messages).toHaveLength(1);
    expect(tx.messages[0]?.address).toBe(PAYMENT_ADDRESS);
    expect(tx.messages[0]?.amount).toBe("1000000000");
    expect(decodeTonComment(tx.messages[0]?.payload ?? "")).toBe(nftComment(123, "server-1"));
    expect(serverPurchaseTx("server-2", 123).messages[0]?.amount).toBe("3000000000");
    expect(() => serverPurchaseTx("unknown", 123)).toThrow();
    expect(() => serverPurchaseTx("server-1", 0)).toThrow("Open Ducky from Telegram");
  });
  it("does not record cancelled or duplicated purchases", () => {
    const state = initialMiningState(0);
    expect(recordServerPurchase(state, { serverId: "server-1", boc: "", submittedAt: 0 })).toBe(
      state,
    );
    const purchase = { serverId: "server-1", boc: "wallet-result", submittedAt: 0 };
    const once = recordServerPurchase(state, purchase);
    expect(recordServerPurchase(once, purchase).serverPurchases).toHaveLength(1);
  });
});

describe("rewards", () => {
  it("calculates welcome rewards strictly above $20 based on Telegram account age", () => {
    const newestYears = estimateTelegramAccountYears(8_200_000_000);
    const oldestYears = estimateTelegramAccountYears(80_000_000);
    expect(newestYears).toBe(1);
    expect(oldestYears).toBe(12);
    expect(accountAgeRewardUsd(newestYears)).toBeGreaterThan(MIN_WELCOME_USD);
    expect(accountAgeRewardUsd(oldestYears)).toBeGreaterThan(accountAgeRewardUsd(newestYears));
  });

  it("pays a small flat FLNT reward per mission, not $5 at the live price", () => {
    expect(TASK_REWARD_FLNT).toBe(3);
    // Six missions pay 18 FLNT total — about a week of mining, not 500 days.
    expect(TASK_REWARD_FLNT * 6).toBeLessThan(20);
  });
  it("pays $7 per qualified referral", () => expect(REFERRAL_USD).toBe(7));
  it("automatically credits the age-based USD reward once at the live price", () => {
    const state = initialMiningState(0);
    const pending = creditWelcomeBalance(state, null, 1_500_000_000);
    expect(pending.welcomeClaimed).toBe(false);
    expect(pending.accountYears).toBe(6);
    expect(pending.welcomeUsd).toBe(56);
    const credited = creditWelcomeBalance(pending, 2, 1_500_000_000);
    expect(credited.coins).toBe(28);
    expect(credited.welcomeClaimed).toBe(true);
    expect(creditWelcomeBalance(credited, 1, 1_500_000_000).coins).toBe(28);
  });

  it("pays the exact age tiers: $26 for 1 year, $44 for 4 years, $92 for 12 years", () => {
    expect(accountAgeRewardUsd(1)).toBe(26);
    expect(accountAgeRewardUsd(4)).toBe(44);
    expect(accountAgeRewardUsd(12)).toBe(92);
    // Clamped: never below the 1-year tier, never above the 12-year tier.
    expect(accountAgeRewardUsd(0)).toBe(26);
    expect(accountAgeRewardUsd(20)).toBe(92);
  });

  it("credits each age tier once in FLNT at a fixed live price", () => {
    // At $0.01 per FLNT the USD tiers convert to exact FLNT amounts.
    const oneYear = creditWelcomeBalance(initialMiningState(0), 0.01, 8_200_000_000);
    expect(oneYear.accountYears).toBe(1);
    expect(oneYear.welcomeUsd).toBe(26);
    expect(oneYear.coins).toBe(2600);
    const fourYears = creditWelcomeBalance(initialMiningState(0), 0.01, 5_000_000_000);
    expect(fourYears.accountYears).toBe(4);
    expect(fourYears.welcomeUsd).toBe(44);
    expect(fourYears.coins).toBe(4400);
    const twelveYears = creditWelcomeBalance(initialMiningState(0), 0.01, 80_000_000);
    expect(twelveYears.accountYears).toBe(12);
    expect(twelveYears.welcomeUsd).toBe(92);
    expect(twelveYears.coins).toBe(9200);
    // A second credit is a no-op even at a different price.
    expect(creditWelcomeBalance(fourYears, 0.02, 5_000_000_000).coins).toBe(4400);
  });

  it("pays USD rewards in coins at the live price", () => {
    expect(usdToCoins(7, 0.1)).toBe(70);
    expect(usdToCoins(7, null)).toBe(0);
  });

  it("gives the welcome gift only once", () => {
    const once = claimWelcome(initialMiningState(0), 70);
    expect(once.coins).toBe(70);
    expect(claimWelcome(once, 70).coins).toBe(70);
  });
});

describe("conversion to GRAM", () => {
  it("converts coins to GRAM at live prices", () => {
    expect(coinsToGram(100, 0.1, 2)).toBe(5);
    const s = convertCoins({ ...initialMiningState(0), coins: 100 }, 100, 0.1, 2);
    expect(s.coins).toBe(0);
    expect(s.gram).toBe(5);
  });
});
describe("game rewards", () => {
  it("credits game coins to the balance", () => {
    const next = creditGameScore(initialMiningState(0), "flight", 20, 0);
    expect(next.coins).toBe(1);
    expect(next.gamesEarnedToday).toBe(1);
  });
  it("caps game rewards at five per UTC day", () => {
    const next = creditGameScore(initialMiningState(0), "g2048", 10000, 0);
    expect(next.coins).toBe(5);
    expect(creditGameScore(next, "flight", 10, 0).coins).toBe(5);
    expect(creditGameScore(next, "flight", 10, 86400000).coins).toBe(5.5);
  });
  it("rejects invalid scores", () => {
    expect(gameRewardFor("flight", NaN)).toBe(0);
    expect(gameRewardFor("g2048", -1)).toBe(0);
  });
  it("retains the exact receiving address", () => {
    expect(PAYMENT_ADDRESS).toBe("UQAp1QxnLJ2z44IooUovvtVShw7hJBEdxCRV3RlbCYC3D8qj");
  });
});

it("requires exactly one hundred ads for withdrawal",()=>{expect(checkWithdrawal({...ready,adsWatched:99}).allowed).toBe(false);expect(checkWithdrawal({...ready,adsWatched:100}).allowed).toBe(true);});

describe("withdrawal requests", () => {
  const ADDRESS = "UQAp1QxnLJ2z44IooUovvtVShw7hJBEdxCRV3RlbCYC3D8qj";
  const OPEN = WITHDRAWAL_OPEN_AT + 1000;
  const withdrawable = () => ({
    ...initialMiningState(0),
    feePaid: true,
    serverPurchases: [{ serverId: "server-1", submittedAt: 0, boc: "boc-1" }],
    adsWatched: 100,
    referrals: 3,
    gram: 5,
    coins: 200,
  });

  it("records a GRAM withdrawal and deducts the balance once", () => {
    const state = withdrawable();
    const next = requestWithdrawal(state, { asset: "GRAM", amount: 2, address: ADDRESS, now: OPEN });
    expect(next).not.toBe(state);
    expect(next.gram).toBe(3);
    expect(next.coins).toBe(200);
    expect(next.withdrawals).toHaveLength(1);
    expect(next.withdrawals[0]).toMatchObject({ asset: "GRAM", amount: 2, address: ADDRESS, status: "pending" });
  });

  it("records a FLNT withdrawal only at the 150 minimum", () => {
    const state = withdrawable();
    expect(requestWithdrawal(state, { asset: "FLNT", amount: 149, address: ADDRESS, now: OPEN })).toBe(state);
    const next = requestWithdrawal(state, { asset: "FLNT", amount: 150, address: ADDRESS, now: OPEN });
    expect(next.coins).toBe(50);
    expect(next.withdrawals).toHaveLength(1);
  });

  it("rejects requests while the withdrawal window is closed", () => {
    const state = withdrawable();
    expect(requestWithdrawal(state, { asset: "GRAM", amount: 1, address: ADDRESS, now: WITHDRAWAL_OPEN_AT - 1 })).toBe(state);
  });

  it("rejects requests when a withdrawal step is unmet", () => {
    const base = withdrawable();
    const noFee = { ...base, feePaid: false };
    expect(requestWithdrawal(noFee, { asset: "GRAM", amount: 1, address: ADDRESS, now: OPEN })).toBe(noFee);
    const noNft = { ...base, serverPurchases: [] };
    expect(requestWithdrawal(noNft, { asset: "GRAM", amount: 1, address: ADDRESS, now: OPEN })).toBe(noNft);
    const fewAds = { ...base, adsWatched: 99 };
    expect(requestWithdrawal(fewAds, { asset: "GRAM", amount: 1, address: ADDRESS, now: OPEN })).toBe(fewAds);
  });

  it("rejects bad amounts and addresses", () => {
    const state = withdrawable();
    expect(requestWithdrawal(state, { asset: "GRAM", amount: 0, address: ADDRESS, now: OPEN })).toBe(state);
    expect(requestWithdrawal(state, { asset: "GRAM", amount: -1, address: ADDRESS, now: OPEN })).toBe(state);
    expect(requestWithdrawal(state, { asset: "GRAM", amount: 6, address: ADDRESS, now: OPEN })).toBe(state);
    expect(requestWithdrawal(state, { asset: "GRAM", amount: 1, address: "", now: OPEN })).toBe(state);
    expect(requestWithdrawal(state, { asset: "GRAM", amount: 1, address: "short", now: OPEN })).toBe(state);
    expect(isPayoutAddress(ADDRESS)).toBe(true);
    expect(isPayoutAddress("")).toBe(false);
  });

  it("allows only one pending request per asset", () => {
    const state = withdrawable();
    const first = requestWithdrawal(state, { asset: "GRAM", amount: 1, address: ADDRESS, now: OPEN });
    expect(requestWithdrawal(first, { asset: "GRAM", amount: 1, address: ADDRESS, now: OPEN + 1 })).toBe(first);
    const other = requestWithdrawal(first, { asset: "FLNT", amount: 150, address: ADDRESS, now: OPEN + 1 });
    expect(other.withdrawals).toHaveLength(2);
  });

  it("sets the smallest convertible GRAM receipt at 0.001", () => {
    expect(MIN_CONVERT_RECEIVE_GRAM).toBe(0.001);
  });
});
