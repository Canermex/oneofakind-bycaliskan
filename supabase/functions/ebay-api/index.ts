import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const EBAY_APP_ID = Deno.env.get("EBAY_APP_ID")!;
const EBAY_CERT_ID = Deno.env.get("EBAY_CERT_ID")!;
const EBAY_RU_NAME = Deno.env.get("EBAY_RU_NAME")!;

// Simple in-memory app-level token cache
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAppToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }
  const credentials = btoa(`${EBAY_APP_ID}:${EBAY_CERT_ID}`);
  const response = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope",
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`eBay auth failed: ${err}`);
  }
  const data = await response.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in ?? 7200) * 1000,
  };
  return cachedToken.token;
}

async function refreshUserToken(
  adminClient: ReturnType<typeof createClient>,
  userId: string,
  refreshToken: string
): Promise<string> {
  const credentials = btoa(`${EBAY_APP_ID}:${EBAY_CERT_ID}`);
  const res = await fetch("https://api.ebay.com/identity/v1/oauth2/token", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      redirect_uri: EBAY_RU_NAME,
    }).toString(),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${await res.text()}`);
  const data = await res.json();
  const now = Date.now();
  const accessExpiresAt = new Date(now + (data.expires_in ?? 7200) * 1000).toISOString();
  await adminClient.from("ebay_tokens").update({
    access_token: data.access_token,
    access_token_expires_at: accessExpiresAt,
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);
  return data.access_token;
}

async function getUserToken(
  adminClient: ReturnType<typeof createClient>,
  userId: string
): Promise<string | null> {
  const { data } = await adminClient
    .from("ebay_tokens")
    .select("access_token, refresh_token, access_token_expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return null;

  const expiresAt = new Date(data.access_token_expires_at).getTime();
  if (Date.now() < expiresAt - 60_000) return data.access_token;

  // Token expired — refresh it
  if (data.refresh_token) {
    return await refreshUserToken(adminClient, userId, data.refresh_token);
  }
  return null;
}

function ebayHeaders(token: string) {
  return {
    "Authorization": `Bearer ${token}`,
    "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
    "Content-Type": "application/json",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    // ─── ORDERS (requires user token) ──────────────────────────────────────────
    if (action === "orders") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "Authorization required" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const adminClient = createClient(supabaseUrl, supabaseServiceKey);

      // Get user from JWT
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: userError } = await userClient.auth.getUser();
      if (userError || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const userToken = await getUserToken(adminClient, user.id);
      if (!userToken) {
        return new Response(JSON.stringify({ error: "eBay account not connected" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const limit = url.searchParams.get("limit") || "50";
      const ordersRes = await fetch(
        `https://api.ebay.com/buy/order/v2/order?limit=${limit}`,
        { headers: ebayHeaders(userToken) }
      );

      if (!ordersRes.ok) {
        const err = await ordersRes.text();
        return new Response(JSON.stringify({ error: err }), {
          status: ordersRes.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const data = await ordersRes.json();
      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // All other actions use the app-level token
    const token = await getAppToken();

    // ─── SEARCH ────────────────────────────────────────────────────────────────
    if (action === "search") {
      const keywords = url.searchParams.get("keywords") || "";
      const limit = url.searchParams.get("limit") || "20";
      const offset = url.searchParams.get("offset") || "0";
      const minPrice = url.searchParams.get("minPrice");
      const maxPrice = url.searchParams.get("maxPrice");
      const condition = url.searchParams.get("condition");
      const sort = url.searchParams.get("sort") || "BEST_MATCH";
      const categoryId = url.searchParams.get("categoryId");
      const bestOffer = url.searchParams.get("bestOffer");

      let searchUrl =
        `https://api.ebay.com/buy/browse/v1/item_summary/search` +
        `?q=${encodeURIComponent(keywords)}` +
        `&limit=${limit}&offset=${offset}&sort=${sort}` +
        `&fieldgroups=EXTENDED`;

      if (categoryId) searchUrl += `&category_ids=${categoryId}`;

      const filters: string[] = [];
      if (minPrice || maxPrice) {
        let pf = "price:[";
        pf += minPrice ? minPrice : "*";
        pf += "..";
        pf += maxPrice ? maxPrice : "*";
        pf += "],priceCurrency:USD";
        filters.push(pf);
      }
      if (condition && condition !== "all") {
        filters.push(`conditionIds:{${condition}}`);
      }
      if (bestOffer === "true") {
        filters.push("buyingOptions:{BEST_OFFER}");
      }
      if (filters.length > 0) {
        searchUrl += `&filter=${encodeURIComponent(filters.join(","))}`;
      }

      const res = await fetch(searchUrl, { headers: ebayHeaders(token) });
      const text = await res.text();

      if (!res.ok) {
        return new Response(JSON.stringify({ error: text }), {
          status: res.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const data = JSON.parse(text);
      if (data.itemSummaries) {
        data.itemSummaries = data.itemSummaries.map((item: Record<string, unknown>) => {
          const hasDiscount =
            (item.marketingPrice as Record<string, unknown> | undefined) !== undefined ||
            (item.discountAmount as Record<string, unknown> | undefined) !== undefined;
          return { ...item, _hasDiscount: hasDiscount };
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ─── ITEM DETAIL ───────────────────────────────────────────────────────────
    if (action === "item") {
      const itemId = url.searchParams.get("itemId");
      if (!itemId) {
        return new Response(JSON.stringify({ error: "itemId required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const itemRes = await fetch(
        `https://api.ebay.com/buy/browse/v1/item/${encodeURIComponent(itemId)}`,
        { headers: ebayHeaders(token) }
      );

      const data = await itemRes.json();
      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action. Use: search, item, orders" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
