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
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  // A new production deploy ships new hashed JS chunks; a Telegram WebView
  // holding cached pre-deploy HTML can then fail to load a route chunk and
  // land on this page ("This page didn't load"). That failure is transient
  // — a single hard reload fetches the new chunks — so reload once instead
  // of stranding the player here. The session flag prevents reload loops
  // if the chunk keeps failing for another reason.
  useEffect(() => {
    const message = error instanceof Error ? error.message : String(error);
    if (/loading chunk|failed to fetch dynamically imported module|importing a module script failed/i.test(message)) {
      try {
        if (!sessionStorage.getItem("ducky-chunk-reload")) {
          sessionStorage.setItem("ducky-chunk-reload", "1");
          window.location.reload();
        }
      } catch {
        /* storage unavailable — fall through to the manual buttons below */
      }
    }
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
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
