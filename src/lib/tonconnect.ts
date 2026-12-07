/** Wallets fetch the manifest themselves, so it must be on a publicly reachable host. */
export const PUBLISHED_APP_ORIGIN =
  "https://stone-livid.vercel.app";

/** Use the published public endpoint, never a temporary development deployment. */
export const TON_MANIFEST_URL =
  `${PUBLISHED_APP_ORIGIN}/api/public/tonconnect-manifest.json`;

/**
 * Hosts whose own manifest a wallet can actually fetch. Only the published
 * production host (and the legacy Lovable published host) qualify: Vercel
 * preview deployments are behind Vercel's login wall, so a wallet's servers
 * get a login page instead of the manifest JSON and the connection fails.
 * Lovable preview hosts answer 401/403 to a wallet's own servers, and a
 * phone cannot reach a dev machine.
 */
const PUBLIC_HOSTS = new Set([
  "stone-livid.vercel.app",
  "utya-miner.lovable.app",
]);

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
  return PUBLIC_HOSTS.has(hostname);
};

/**
 * The manifest URL a wallet should fetch.
 * On a public host (the published site) it mirrors that host so the wallet's
 * `url` check matches the dApp origin; on a private preview or dev host it
 * falls back to the published site, which a wallet can actually reach.
 */
export const tonManifestUrlForHost = (host: string | null | undefined) => {
  if (host && isPublicHost(host)) {
    return `https://${host}/api/public/tonconnect-manifest.json`;
  }
  return TON_MANIFEST_URL;
};

export const tonManifestUrl = () => {
  if (typeof window !== "undefined") {
    return tonManifestUrlForHost(window.location.host);
  }
  return TON_MANIFEST_URL;
};
