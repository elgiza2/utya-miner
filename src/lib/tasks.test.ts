import { describe, expect, it } from "vitest";
import { TASKS } from "./tasks";

describe("UTYA tasks", () => {
  it("removes Play Talon and includes all requested Ceyo and Oraien community tasks", () => {
    expect(
      TASKS.some((t) => t.id === "open-talon" || t.title.toLowerCase().includes("talon")),
    ).toBe(false);
    const urls = TASKS.map((t) => t.url);
    expect(urls).toContain("https://t.me/ceyomini");
    expect(urls).toContain("https://t.me/Ceyominibot?startapp");
    expect(urls).toContain("https://t.me/oraien");
    expect(TASKS).toHaveLength(3);
  });
});
