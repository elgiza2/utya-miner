/** Minimal Telegram Mini App helpers (the SDK script is loaded in the root head). */

export interface TgUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface TgSafeArea {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

interface TgWebApp {
  initData?: string;
  initDataUnsafe?: { user?: TgUser; start_param?: string };
  ready?: () => void;
  expand?: () => void;
  requestFullscreen?: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (c: string) => void;
  setBackgroundColor?: (c: string) => void;
  isVersionAtLeast?: (v: string) => boolean;
  isExpanded?: boolean;
  /** Real viewport size in CSS px (Bot API 6.0+). */
  viewportHeight?: number;
  viewportStableHeight?: number;
  /** Telegram chrome insets, Bot API 8.0+ — the floating close button and
   * the header area the WebView scrolls under. */
  safeAreaInset?: TgSafeArea;
  contentSafeAreaInset?: TgSafeArea;
  onEvent?: (event: string, cb: () => void) => void;
  offEvent?: (event: string, cb: () => void) => void;
  HapticFeedback?: { impactOccurred?: (s: "light" | "medium" | "heavy") => void };
}

/** App background — must match --background in styles.css so the Telegram
 * chrome blends into the app instead of framing it. */
export const TG_BACKGROUND = "#0b0b0b";

const setViewportVar = (name: string, px: number | undefined) => {
  if (typeof document === "undefined") return;
  if (typeof px !== "number" || !Number.isFinite(px)) return;
  document.documentElement.style.setProperty(name, `${Math.max(0, Math.round(px))}px`);
};

/**
 * Mirror Telegram's real viewport + safe areas into the CSS vars styles.css
 * reads (--tg-viewport-stable-height, --tg-safe-area-inset-*, --tg-content-
 * safe-area-inset-*). Without this the vars stay at their 0px fallbacks and
 * the app's top padding is just 20px, so content slides under Telegram's
 * floating close button. Returns false when there is no WebApp object (or no
 * document, e.g. SSR) so the caller can retry once the script loads.
 */
export const applyTelegramViewportVars = (app: TgWebApp | null): boolean => {
  if (!app || typeof document === "undefined") return false;
  if (typeof app.viewportStableHeight === "number") {
    setViewportVar("--tg-viewport-stable-height", app.viewportStableHeight);
  }
  if (typeof app.viewportHeight === "number") {
    setViewportVar("--tg-viewport-height", app.viewportHeight);
  }
  const safe = app.safeAreaInset;
  if (safe) {
    setViewportVar("--tg-safe-area-inset-top", safe.top);
    setViewportVar("--tg-safe-area-inset-bottom", safe.bottom);
    setViewportVar("--tg-safe-area-inset-left", safe.left);
    setViewportVar("--tg-safe-area-inset-right", safe.right);
  }
  const content = app.contentSafeAreaInset;
  if (content) {
    setViewportVar("--tg-content-safe-area-inset-top", content.top);
    setViewportVar("--tg-content-safe-area-inset-bottom", content.bottom);
    setViewportVar("--tg-content-safe-area-inset-left", content.left);
    setViewportVar("--tg-content-safe-area-inset-right", content.right);
  }
  return true;
};

/** viewportChanged re-fires whenever the safe areas move (keyboard, expand,
 * collapse) — keep the vars in sync. Subscribed at most once per WebApp
 * object, so retries of applyTelegramFullscreen don't stack listeners. */
const viewportListeners = new WeakSet<object>();

/** Apply the fullscreen setup to a loaded WebApp object. Returns false when
 * the object is missing so the caller can retry once the script loads. */
export const applyTelegramFullscreen = (app: TgWebApp | null): boolean => {
  if (!app) return false;
  try {
    app.ready?.();
    app.expand?.();
    if (app.isVersionAtLeast?.("8.0")) app.requestFullscreen?.();
    app.disableVerticalSwipes?.();
    app.setHeaderColor?.(TG_BACKGROUND);
    app.setBackgroundColor?.(TG_BACKGROUND);
    applyTelegramViewportVars(app);
    if (!viewportListeners.has(app)) {
      try {
        app.onEvent?.("viewportChanged", () => applyTelegramViewportVars(app));
        viewportListeners.add(app);
      } catch {
        /* older clients without onEvent — vars are still set once above */
      }
    }
    return true;
  } catch {
    return false;
  }
};

export const initTelegramFullscreen = () => {
  if (applyTelegramFullscreen(getWebApp())) return;
  // The Telegram script loads in <head> but may land after first paint —
  // retry briefly instead of silently never going fullscreen.
  let attempts = 0;
  const timer = setInterval(() => {
    attempts += 1;
    if (applyTelegramFullscreen(getWebApp()) || attempts >= 20) clearInterval(timer);
  }, 100);
};

export const getWebApp = (): TgWebApp | null => {
  if (typeof window === "undefined") return null;
  return (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp ?? null;
};

export const getTelegramUser = (): TgUser | null => getWebApp()?.initDataUnsafe?.user ?? null;

export const haptic = (style: "light" | "medium" | "heavy" = "light") => {
  try {
    getWebApp()?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    /* ignore */
  }
};

export const openTelegramLink = (url: string) => {
  const app = getWebApp() as (TgWebApp & { openTelegramLink?: (u: string) => void; openLink?: (u: string) => void }) | null;
  try {
    if (app?.initData && app.openTelegramLink && url.startsWith("https://t.me/")) return app.openTelegramLink(url);
    if (app?.initData && app.openLink) return app.openLink(url);
  } catch {
    /* fall through */
  }
  window.open(url, "_blank", "noopener,noreferrer");
};
