import { handleNmmsApi } from "../workers/nmms-worker.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Handle /api/* endpoints via workers/nmms-worker.js
    if (url.pathname.startsWith("/api/")) {
      return handleNmmsApi(request, env, ctx);
    }

    // Serve static portal files from ./public via Cloudflare Assets binding
    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      headers.set("X-Frame-Options", "DENY");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return new Response("NMMS Portal static assets binding not configured.", {
      status: 500,
    });
  },
};
