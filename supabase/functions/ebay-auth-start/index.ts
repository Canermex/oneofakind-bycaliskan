import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const EBAY_APP_ID = Deno.env.get("EBAY_APP_ID") ?? "canercal-OneofaKi-PRD-afa813304-79c59fe0";
const EBAY_RU_NAME = Deno.env.get("EBAY_RU_NAME") ?? "caner_caliskan-canercal-Oneofa-eovmasnx";

const SCOPES = [
  "https://api.ebay.com/oauth/api_scope",
  "https://api.ebay.com/oauth/api_scope/buy.order.readonly",
  "https://api.ebay.com/oauth/api_scope/buy.guest.order",
].join(" ");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authUrl =
      `https://auth.ebay.com/oauth2/authorize` +
      `?client_id=${encodeURIComponent(EBAY_APP_ID)}` +
      `&response_type=code` +
      `&redirect_uri=${encodeURIComponent(EBAY_RU_NAME)}` +
      `&scope=${encodeURIComponent(SCOPES)}` +
      `&prompt=login`;

    return new Response(JSON.stringify({ url: authUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
