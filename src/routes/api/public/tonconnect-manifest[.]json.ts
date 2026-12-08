import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/tonconnect-manifest.json")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        return Response.json(
          // Public file in /public — the old Lovable-hosted pointer 404ed everywhere.
          { "ton-connect-manifest-version": "2.0.0", url: origin, name: "Ducky", iconUrl: new URL("/stone-icon.png", origin).href },
          {
            headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" },
          },
        );
      },
    },
  },
});
