import { createFileRoute } from "@tanstack/react-router";
import welcomeAsset from "@/assets/nft/penguin-welcome.jpg.asset.json";
export const Route = createFileRoute("/api/public/tonconnect-manifest.json")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        return Response.json(
          { url: origin, name: "Lumi", iconUrl: new URL(welcomeAsset.url, origin).href },
          {
            headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" },
          },
        );
      },
    },
  },
});
