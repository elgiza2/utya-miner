// MUST stay first, and MUST be a call, not a bare side-effect import:
// the repo sets "sideEffects": false, which tree-shakes a bare import out
// of the bundle. This defines the browser `Buffer` global (see
// ./buffer-polyfill) before any lazy route chunk can evaluate `@ton/core`.
import { ensureBuffer } from "../lib/buffer-polyfill";
ensureBuffer();
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { persistQueries } from "@/lib/query-cache";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { reportClientErrorToServer } from "../lib/client-error-report";
import { chunkReloadUrl, isChunkLoadError, reloadForChunkError } from "../lib/chunk-recovery";
import { initTelegramFullscreen } from "../lib/telegram";
import { tonManifestUrl } from "../lib/tonconnect";
import { TonConnectUIProvider } from "@tonconnect/ui-react";
import { APP_LINK } from "../lib/bot";
import { CommandBar } from "../components/flint/CommandBar";



function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const chunkError = isChunkLoadError(error);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    // Production has no Lovable editor hooks, so without this beacon the
    // real error behind this screen is invisible anywhere. It logs to the
    // server console (Vercel logs) — never shown to the user.
    reportClientErrorToServer(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  // A new production deploy ships new hashed JS chunks; a Telegram WebView
  // holding cached pre-deploy HTML can then fail to load a route chunk and
  // land on this page. That failure is transient — a fresh load fixes it —
  // so reload to a cache-busted URL instead of stranding the player here.
  // The budget (a few attempts close together) stops a genuinely broken
  // deploy from looping forever; the manual button below always reloads.
  useEffect(() => {
    if (chunkError) reloadForChunkError();
  }, [error, chunkError]);

  // "Try again" used to retry the same dead import inside the SPA
  // (router.invalidate), which can never succeed for a 404 chunk. For chunk
  // errors, go back to the server for fresh files instead.
  const tryAgain = () => {
    if (chunkError) {
      window.location.href = chunkReloadUrl(window.location.href);
      return;
    }
    router.invalidate();
    reset();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {chunkError
            ? "The app was just updated, so this page is still using old files. We're loading the new version now."
            : "Something went wrong while opening this page."}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          If it still doesn't open, close the app completely and open it again from Telegram.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={tryAgain}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { name: "theme-color", content: "#e10600" },
      { title: "Ducky — Mine FLNT, Win Big" },
      { name: "description", content: "Mine FLNT with Ducky on Telegram and cash out in GRAM." },
      { property: "og:title", content: "Ducky — Mine FLNT, Win Big" },
      { property: "og:description", content: "Mine FLNT with Ducky on Telegram and cash out in GRAM." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/png" },

    ],
    scripts: [{ src: "https://telegram.org/js/telegram-web-app.js?59" }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => initTelegramFullscreen(), []);
  useEffect(() => persistQueries(queryClient), [queryClient]);
  // Uncaught client errors (including failed chunk loads that never reach
  // the router boundary) used to be invisible in production. Forward them
  // to the server log, throttled inside the reporter.
  useEffect(() => {
    const onError = (event: ErrorEvent) =>
      reportClientErrorToServer(event.error ?? event.message, { boundary: "window.onerror" });
    const onRejection = (event: PromiseRejectionEvent) =>
      reportClientErrorToServer(event.reason, { boundary: "window.unhandledrejection" });
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TonConnectUIProvider
        manifestUrl={tonManifestUrl()}
        actionsConfiguration={{ twaReturnUrl: APP_LINK, returnStrategy: "back" }}
      >
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        {/* Background lives here so it is not re-downloaded on every page change. */}

        <svg className="absolute h-0 w-0" aria-hidden="true">
          <filter id="c3-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.35 0" />
            <feComposite in2="SourceGraphic" operator="in" result="noise" />
            <feBlend in="SourceGraphic" in2="noise" mode="multiply" />
          </filter>
        </svg>
        <Outlet />
        <CommandBar />
        {/* Toasts sit below the Telegram header / safe area instead of sliding
            under the floating close button (the default 32px offset lands
            them right on top of it). */}
        <Toaster
          theme="dark"
          position="top-center"
          offset={{
            top: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-area-inset-top, 0px) + var(--tg-content-safe-area-inset-top, 0px) + 12px)",
          }}
        />
      </TonConnectUIProvider>
    </QueryClientProvider>
  );
}
