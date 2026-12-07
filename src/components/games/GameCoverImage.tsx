import { useState } from "react";
import { PUBLISHED_APP_ORIGIN } from "@/lib/tonconnect";

/** Public URLs also work before hydration, when image error handlers are not attached yet. */
export function GameCoverImage({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  const [retry, setRetry] = useState(false);
  const publicSrc = src.startsWith("/") ? `${PUBLISHED_APP_ORIGIN}${src}` : src;
  return <img
    src={retry ? src : publicSrc}
    alt={alt}
    loading={eager ? "eager" : "lazy"}
    decoding="async"
    onError={() => { if (!retry && publicSrc !== src) setRetry(true); }}
  />;
}