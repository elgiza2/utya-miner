/** Wallets fetch the manifest themselves, so it must be on a publicly reachable host. */
export const PUBLISHED_APP_ORIGIN =
  "https://project--d22f6294-2eb4-41fe-9c64-03edd06ec9c7.lovable.app";

/** The manifest the wallet is handed when the current host cannot serve it. */
export const TON_MANIFEST_URL =
  "https://project--d22f6294-2eb4-41fe-9c64-03edd06ec9c7-dev.lovable.app/api/public/tonconnect-manifest.json";

/** Lovable preview hosts answer 401/403 to a wallet's own servers, and a phone cannot reach a dev machine. */
const isPublicHost = (host: string) => {
  const [hostname = ""] = host.split(":");
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname === "[::1]"
  ) {
    return false;
  }
  const preview = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--/.test(hostname);
  const dev = /^project--.+-dev\./.test(hostname);
  return !preview && !dev;
};

/**
 * The manifest URL a wallet should fetch.
 * On a public host (the published site) it mirrors that host so the wallet's
 * `url` check matches the dApp origin; on a private preview or dev host it
 * falls back to the published site, which a wallet can actually reach.
 */
export const tonManifestUrl = () => {
  if (typeof window !== "undefined" && isPublicHost(window.location.host)) {
    return `${window.location.origin}/api/public/tonconnect-manifest.json`;
  }
  return TON_MANIFEST_URL;
};
