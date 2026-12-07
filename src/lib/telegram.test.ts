import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyTelegramFullscreen,
  getTelegramUser,
  initTelegramFullscreen,
  TG_BACKGROUND,
} from "./telegram";

type MockWebApp = {
  ready: ReturnType<typeof vi.fn<() => void>>;
  expand: ReturnType<typeof vi.fn<() => void>>;
  requestFullscreen: ReturnType<typeof vi.fn<() => void>>;
  disableVerticalSwipes: ReturnType<typeof vi.fn<() => void>>;
  setHeaderColor: ReturnType<typeof vi.fn<(c: string) => void>>;
  setBackgroundColor: ReturnType<typeof vi.fn<(c: string) => void>>;
  isVersionAtLeast: (v: string) => boolean;
  initDataUnsafe?: { user?: { id: number; first_name: string } };
};

const mockWebApp = (version = "8.0"): MockWebApp => ({
  ready: vi.fn<() => void>(),
  expand: vi.fn<() => void>(),
  requestFullscreen: vi.fn<() => void>(),
  disableVerticalSwipes: vi.fn<() => void>(),
  setHeaderColor: vi.fn<(c: string) => void>(),
  setBackgroundColor: vi.fn<(c: string) => void>(),
  isVersionAtLeast: (v: string) => version >= v,
});

const setTelegram = (app: MockWebApp | null) => {
  Object.defineProperty(window, "Telegram", {
    configurable: true,
    value: app ? { WebApp: app } : undefined,
  });
};

afterEach(() => {
  Object.defineProperty(window, "Telegram", { configurable: true, value: undefined });
  vi.useRealTimers();
});

describe("telegram fullscreen", () => {
  it("matches the app background so the Telegram chrome blends in", () => {
    expect(TG_BACKGROUND).toBe("#0b0b0b");
  });

  it("returns false without a WebApp object", () => {
    expect(applyTelegramFullscreen(null)).toBe(false);
  });

  it("readies, expands, requests fullscreen on Bot API 8.0+, and sets colors", () => {
    const app = mockWebApp("8.0");
    expect(applyTelegramFullscreen(app)).toBe(true);
    expect(app.ready).toHaveBeenCalledOnce();
    expect(app.expand).toHaveBeenCalledOnce();
    expect(app.requestFullscreen).toHaveBeenCalledOnce();
    expect(app.disableVerticalSwipes).toHaveBeenCalledOnce();
    expect(app.setHeaderColor).toHaveBeenCalledWith("#0b0b0b");
    expect(app.setBackgroundColor).toHaveBeenCalledWith("#0b0b0b");
  });

  it("skips requestFullscreen below Bot API 8.0 but still expands", () => {
    const app = mockWebApp("7.7");
    expect(applyTelegramFullscreen(app)).toBe(true);
    expect(app.expand).toHaveBeenCalledOnce();
    expect(app.requestFullscreen).not.toHaveBeenCalled();
  });

  it("retries until the Telegram script loads, then applies fullscreen", () => {
    vi.useFakeTimers();
    setTelegram(null);
    initTelegramFullscreen();
    const app = mockWebApp("8.0");
    setTimeout(() => setTelegram(app), 250);
    vi.advanceTimersByTime(1000);
    expect(app.ready).toHaveBeenCalledOnce();
    expect(app.expand).toHaveBeenCalledOnce();
  });

  it("stops retrying after 2s without a WebApp object and never throws", () => {
    vi.useFakeTimers();
    setTelegram(null);
    expect(() => {
      initTelegramFullscreen();
      vi.advanceTimersByTime(5000);
    }).not.toThrow();
  });

  it("reads the Telegram user from initDataUnsafe", () => {
    const app = mockWebApp("8.0");
    app.initDataUnsafe = { user: { id: 42, first_name: "Hamza" } };
    setTelegram(app);
    expect(getTelegramUser()).toEqual({ id: 42, first_name: "Hamza" });
  });
});
