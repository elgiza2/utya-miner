/**
 * The 9 Duck NFT posters — real bundled files, not Lovable-hosted pointers.
 * The old *.asset.json pointers (/__l5e/...) 404 on every non-Lovable host,
 * which is why the collection, profile and home teaser showed broken images.
 * Order matches SERVERS in mining.ts: index 0 = Royal Duck … 8 = Prism Duck.
 */
import royal from "@/assets/ducks/duck-royal.webp";
import cool from "@/assets/ducks/duck-cool.webp";
import dj from "@/assets/ducks/duck-dj.webp";
import astro from "@/assets/ducks/duck-astro.webp";
import blossom from "@/assets/ducks/duck-blossom.webp";
import pirate from "@/assets/ducks/duck-pirate.webp";
import wizard from "@/assets/ducks/duck-wizard.webp";
import cyber from "@/assets/ducks/duck-cyber.webp";
import prism from "@/assets/ducks/duck-prism.webp";

export const serverImages = [royal, cool, dj, astro, blossom, pirate, wizard, cyber, prism].map(
  (url) => ({ url }),
);
