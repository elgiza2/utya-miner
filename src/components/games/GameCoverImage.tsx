import { useState } from "react";
import { PUBLISHED_APP_ORIGIN } from "@/lib/tonconnect";

/** Retry failed preview asset requests through the publicly reachable deployment. */
export function GameCoverImage({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  const [retry, setRetry] = useState(false);
  const publicSrc = src.startsWith("/") ? `${PUBLISHED_APP_ORIGIN}${src}` : src;
  return <img
    src={retry ? publicSrc : src}
    alt={alt}
    loading={eager ? "eager" : "lazy"}
    decoding="async"
    onError={() => { if (!retry && publicSrc !== src) setRetry(true); }}
  />;
}