import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  readPlayer: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("./lumi-identity.server", () => ({
  telegramIdentity: mocks.identity,
  readPlayer: mocks.readPlayer,
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: mocks.rpc },
}));
import { grantLuckCredit, openLuckBoxServer } from "./luckbox.server";
import { initialMiningState, paidBoxCount } from "./mining";

describe("openLuckBoxServer ticket spend (regression: full box cost)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.identity.mockResolvedValue({ id: 7 });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });

  const playerWithTickets = (tickets: number) => {
    mocks.readPlayer.mockResolvedValue({
      state: { ...initialMiningState(), tickets },
      version: 1,
    });
  };

  it("Silver spends 3 tickets, not 1", async () => {
    playerWithTickets(5);
    const result = await openLuckBoxServer("signed", "silver", "tickets");
    expect(result.box).toBe("silver");
    expect(result.ticketsLeft).toBe(2);
  });

  it("Gold spends 5 tickets, not 1", async () => {
    playerWithTickets(5);
    const result = await openLuckBoxServer("signed", "gold", "tickets");
    expect(result.box).toBe("gold");
    expect(result.ticketsLeft).toBe(0);
  });

  it("Silver with only 2 tickets is refused", async () => {
    playerWithTickets(2);
    await expect(openLuckBoxServer("signed", "silver", "tickets")).rejects.toThrow(
      "Not enough tickets",
    );
  });

  it("TON-paid Silver credit lands in paidBoxes (widened BoxTier)", async () => {
    playerWithTickets(0);
    const { state, granted } = await grantLuckCredit(7, "order-1", { box: "silver" });
    expect(granted).toBe(1);
    expect(paidBoxCount(state, "silver")).toBe(1);
    expect(paidBoxCount(state, "diamond")).toBe(0);
  });
});
