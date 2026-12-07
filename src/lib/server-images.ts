/**
 * The 9 Tiger NFT posters — real bundled files, not Lovable-hosted pointers.
 * The old *.asset.json pointers (/__l5e/...) 404 on every non-Lovable host,
 * which is why the collection, profile and home teaser showed broken images.
 * Order matches SERVERS in mining.ts: index 0 = Royal Tiger … 8 = Prism Tiger.
 */
import royal from "@/assets/tigers/tiger-royal.webp";
import cool from "@/assets/tigers/tiger-cool.webp";
import dj from "@/assets/tigers/tiger-dj.webp";
import astro from "@/assets/tigers/tiger-astro.webp";
import blossom from "@/assets/tigers/tiger-blossom.webp";
import pirate from "@/assets/tigers/tiger-pirate.webp";
import wizard from "@/assets/tigers/tiger-wizard.webp";
import cyber from "@/assets/tigers/tiger-cyber.webp";
import prism from "@/assets/tigers/tiger-prism.webp";

export const serverImages = [royal, cool, dj, astro, blossom, pirate, wizard, cyber, prism].map(
  (url) => ({ url }),
);
