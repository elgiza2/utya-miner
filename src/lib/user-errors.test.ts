import { describe, expect, it, vi } from "vitest";
import { userErrorMessage } from "./user-errors";

describe("userErrorMessage", () => {
  it("never shows raw technical detail to the user", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const shown = userErrorMessage(
      new Error("TON confirmation unavailable (404). Your purchase remains pending."),
      "Purchase not completed.",
    );
    expect(shown).not.toContain("TON");
    expect(shown).not.toContain("404");
    expect(shown).toContain("wait a few seconds");
    // ...but the technical detail is still logged for developers.
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("maps payment-confirmation failures to a plain pending message", () => {
    expect(
      userErrorMessage(new Error("different confirmation path"), "Purchase not completed."),
    ).toContain("couldn't confirm your payment");
    expect(
      userErrorMessage(new Error("on-chain verification failed"), "Purchase not completed."),
    ).toContain("couldn't confirm your payment");
  });

  it("maps network failures to a plain connection message", () => {
    expect(userErrorMessage(new Error("Failed to fetch"), "Try again.")).toContain("No connection");
    expect(userErrorMessage(new Error("Ad loading timed out."), "Try again.")).toContain(
      "No connection",
    );
  });

  it("maps chunk failures to the close-and-reopen guidance", () => {
    expect(
      userErrorMessage(
        new Error("Failed to fetch dynamically imported module: /assets/wallet-x.js"),
        "Try again.",
      ),
    ).toContain("Close the app completely");
  });

  it("falls back to the caller's plain message for unknown errors", () => {
    expect(userErrorMessage(new Error("Something odd happened"), "Could not start game.")).toBe(
      "Could not start game.",
    );
    expect(userErrorMessage("weird", "Could not start game.")).toBe("Could not start game.");
  });
});
