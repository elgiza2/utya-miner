import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  upsert: vi.fn(),
  header: vi.fn(),
  maybeSingle: vi.fn(),
  select: vi.fn(),
}));
vi.mock("./lumi-identity.server", () => ({ telegramIdentity: mocks.identity }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: mocks.header }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) =>
      table === "lumi_players"
        ? { select: (...args: unknown[]) => mocks.select(...args) }
        : { upsert: mocks.upsert },
  },
}));
import { isLumiAdminId, parseAdminIds, requireLumiAdmin } from "./lumi-admin.server";

describe("parseAdminIds", () => {
  it("parses comma-separated ids and trims whitespace", () => {
    expect(parseAdminIds("123456, 789012")).toEqual([123456, 789012]);
  });
  it("drops non-numeric, zero and negative entries", () => {
    expect(parseAdminIds("123,abc,0,-5,  ")).toEqual([123]);
  });
  it("returns an empty list for empty or absent values", () => {
    expect(parseAdminIds("")).toEqual([]);
    expect(parseAdminIds(undefined)).toEqual([]);
  });
});

describe("admin permission boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.identity.mockResolvedValue({ id: 123456 });
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.select.mockReturnValue({
      order: () => ({ limit: () => ({ maybeSingle: mocks.maybeSingle }) }),
    });
    mocks.maybeSingle.mockResolvedValue({ data: { id: 123456 }, error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("authorizes an id on the TELEGRAM_ADMIN_IDS allowlist", async () => {
    vi.stubEnv("TELEGRAM_ADMIN_IDS", "123456, 789012");
    await expect(requireLumiAdmin("signed-test-launch")).resolves.toBeUndefined();
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.upsert).toHaveBeenCalledWith({ user_id: 123456, role: "admin" });
  });
  it("does not authorize an id missing from a non-empty allowlist", async () => {
    vi.stubEnv("TELEGRAM_ADMIN_IDS", "789012");
    await expect(requireLumiAdmin("signed-test-launch")).rejects.toThrow("Admin access");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("authorizes the earliest-registered player when the allowlist is empty", async () => {
    await expect(requireLumiAdmin("signed-test-launch")).resolves.toBeUndefined();
    expect(mocks.select).toHaveBeenCalled();
    expect(mocks.upsert).toHaveBeenCalledWith({ user_id: 123456, role: "admin" });
  });
  it("does not authorize a later player when the allowlist is empty", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { id: 999999 }, error: null });
    await expect(requireLumiAdmin("signed-test-launch")).rejects.toThrow("Admin access");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("does not authorize anyone when the allowlist is empty and no players exist", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(requireLumiAdmin("signed-test-launch")).rejects.toThrow("Admin access");
  });
  it("rejects an unsigned request", async () => {
    mocks.header.mockReturnValue(undefined);
    await expect(requireLumiAdmin("")).rejects.toThrow("Sign in");
  });
  it("isLumiAdminId denies a non-admin without touching the database", async () => {
    vi.stubEnv("TELEGRAM_ADMIN_IDS", "789012");
    await expect(isLumiAdminId(123456)).resolves.toBe(false);
    expect(mocks.select).not.toHaveBeenCalled();
  });
});
