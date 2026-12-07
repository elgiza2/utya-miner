/**
 * FLINT character cast — 3D fluffy furry anime characters, bundled directly
 * in the repo (Vite static imports). These are local files, not Lovable
 * asset-host pointers: the *.asset.json pattern only works for images
 * already published to the Lovable asset host, so generated art ships as
 * real .webp files imported here.
 */
import hero from "@/assets/flint-characters/hero.webp";
import fox from "@/assets/flint-characters/fox.webp";
import panther from "@/assets/flint-characters/panther.webp";
import penguin from "@/assets/flint-characters/penguin.webp";
import flintCoin from "@/assets/flnt-coin.webp";

/** The real FLNT currency icon — gold coin medallion with the 3D fluffy tiger face embossed. Use this wherever a FLNT amount is shown, instead of a generic coin glyph. */
export const FLINT_COIN = { url: flintCoin, alt: "FLNT coin — gold medallion with the fluffy tiger face" } as const;

export const FLINT_CHARACTERS = {
  /** Hero — chubby orange tiger, red scarf, gold coin. Home hero + invite. */
  hero: { url: hero, alt: "FLINT — fluffy 3D tiger hero with a red scarf holding a gold coin" },
  /** Fox — golden-orange, playful. Games + store. */
  fox: { url: fox, alt: "Golden fluffy 3D fox, playful" },
  /** Panther — sleek black with gold accents. Missions + wallet. */
  panther: { url: panther, alt: "Sleek black fluffy 3D panther with gold accents" },
  /** Penguin — small round blue-and-cream, cheerful. Tasks + empty states. */
  penguin: { url: penguin, alt: "Small round fluffy 3D penguin waving" },
} as const;

export type FlintCharacterId = keyof typeof FLINT_CHARACTERS;

/** Round-robin cast for quest cards, stamps and strips. */
export const FLINT_CAST: FlintCharacterId[] = ["hero", "fox", "panther", "penguin"];
