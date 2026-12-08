import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyTelegramFullscreen,
  applyTelegramViewportVars,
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
  viewportHeight?: number;
  viewportStableHeight?: number;
  safeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
  contentSafeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
  onEvent: ReturnType<typeof vi.fn<(event: string, cb: () => void) => void>>;
  offEvent: ReturnType<typeof vi.fn<(event: string, cb: () => void) => void>>;
};

const mockWebApp = (version = "8.0"): MockWebApp => ({
  ready: vi.fn<() => void>(),
  expand: vi.fn<() => void>(),
  requestFullscreen: vi.fn<() => void>(),
  disableVerticalSwipes: vi.fn<() => void>(),
  setHeaderColor: vi.fn<(c: string) => void>(),
  setBackgroundColor: vi.fn<(c: string) => void>(),
  isVersionAtLeast: (v: string) => version >= v,
  onEvent: vi.fn<(event: string, cb: () => void) => void>(),
  offEvent: vi.fn<(event: string, cb: () => void) => void>(),
});

const VIEWPORT_VARS = [
  "--tg-viewport-stable-height",
  "--tg-viewport-height",
  "--tg-safe-area-inset-top",
  "--tg-safe-area-inset-bottom",
  "--tg-safe-area-inset-left",
  "--tg-safe-area-inset-right",
  "--tg-content-safe-area-inset-top",
  "--tg-content-safe-area-inset-bottom",
  "--tg-content-safe-area-inset-left",
  "--tg-content-safe-area-inset-right",
];

const clearViewportVars = () => {
  for (const name of VIEWPORT_VARS) document.documentElement.style.removeProperty(name);
};

const readVar = (name: string) => document.documentElement.style.getPropertyValue(name);

const setTelegram = (app: MockWebApp | null) => {
  Object.defineProperty(window, "Telegram", {
    configurable: true,
    value: app ? { WebApp: app } : undefined,
  });
};

afterEach(() => {
  Object.defineProperty(window, "Telegram", { configurable: true, value: undefined });
  clearViewportVars();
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

describe("telegram viewport vars", () => {
  it("returns false without a WebApp object", () => {
    expect(applyTelegramViewportVars(null)).toBe(false);
  });

  it("mirrors viewport height and both safe areas into CSS vars", () => {
    const app = mockWebApp("8.0");
    app.viewportHeight = 800;
    app.viewportStableHeight = 740;
    app.safeAreaInset = { top: 48, bottom: 34, left: 0, right: 0 };
    app.contentSafeAreaInset = { top: 96, bottom: 0, left: 0, right: 0 };
    expect(applyTelegramViewportVars(app)).toBe(true);
    expect(readVar("--tg-viewport-height")).toBe("800px");
    expect(readVar("--tg-viewport-stable-height")).toBe("740px");
    expect(readVar("--tg-safe-area-inset-top")).toBe("48px");
    expect(readVar("--tg-safe-area-inset-bottom")).toBe("34px");
    expect(readVar("--tg-content-safe-area-inset-top")).toBe("96px");
    expect(readVar("--tg-content-safe-area-inset-bottom")).toBe("0px");
  });

  it("ignores missing insets instead of throwing or writing junk", () => {
    const app = mockWebApp("7.7");
    expect(applyTelegramViewportVars(app)).toBe(true);
    for (const name of VIEWPORT_VARS) expect(readVar(name)).toBe("");
  });

  it("syncs the vars when fullscreen is applied", () => {
    const app = mockWebApp("8.0");
    app.viewportStableHeight = 700;
    app.contentSafeAreaInset = { top: 80 };
    expect(applyTelegramFullscreen(app)).toBe(true);
    expect(readVar("--tg-viewport-stable-height")).toBe("700px");
    expect(readVar("--tg-content-safe-area-inset-top")).toBe("80px");
  });

  it("re-applies the vars when Telegram fires viewportChanged", () => {
    const app = mockWebApp("8.0");
    app.viewportStableHeight = 700;
    app.contentSafeAreaInset = { top: 80 };
    applyTelegramFullscreen(app);
    expect(app.onEvent).toHaveBeenCalledWith("viewportChanged", expect.any(Function));
    const handler = app.onEvent.mock.calls.find((c) => c[0] === "viewportChanged")?.[1];
    expect(handler).toBeDefined();
    app.viewportStableHeight = 620;
    app.contentSafeAreaInset = { top: 40 };
    handler?.();
    expect(readVar("--tg-viewport-stable-height")).toBe("620px");
    expect(readVar("--tg-content-safe-area-inset-top")).toBe("40px");
  });
});
