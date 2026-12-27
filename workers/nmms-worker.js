/**
 * Sivagangai District NMMS Portal — Dedicated Worker Module (v1.04)
 * Phase 1 authenticates Schools/Admin via portal.ceosvg.in Worker and Students via D1 EMIS Shards.
 */
export async function handleNmmsApi(request, env, ctx) {
  const url = new URL(request.url);
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Content-Type": "application/json; charset=utf-8",
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (url.pathname === "/api/health") {
    return new Response(
      JSON.stringify({
        ok: true,
        service: "nmms.ceosvg.in",
        version: "1.04",
        phase: "Phase 1 — Distraction-Free Royal-Blue Login + Inline Language Switcher + Cloudflare Direct Build",
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: corsHeaders }
    );
  }

  return new Response(
    JSON.stringify({ ok: false, error: "Endpoint not found" }),
    { status: 404, headers: corsHeaders }
  );
}
