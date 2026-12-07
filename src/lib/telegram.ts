/** Minimal Telegram Mini App helpers (the SDK script is loaded in the root head). */

export interface TgUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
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
  HapticFeedback?: { impactOccurred?: (s: "light" | "medium" | "heavy") => void };
}

/** App background — must match --background in styles.css so the Telegram
 * chrome blends into the app instead of framing it. */
export const TG_BACKGROUND = "#0b0b0b";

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
