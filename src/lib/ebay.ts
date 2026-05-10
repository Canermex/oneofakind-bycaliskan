import { supabase, ebayApiUrl } from "./supabase";
import type { EbaySearchResult, EbayItemDetail } from "./types";

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  return {
    Authorization: `Bearer ${data.session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
  };
}

export async function searchEbay(params: {
  keywords: string;
  limit?: number;
  offset?: number;
  minPrice?: string;
  maxPrice?: string;
  condition?: string;
  sort?: string;
  categoryId?: string;
  bestOffer?: boolean;
}): Promise<EbaySearchResult> {
  const headers = await authHeaders();
  const query = new URLSearchParams({ action: "search", keywords: params.keywords });
  if (params.limit) query.set("limit", String(params.limit));
  if (params.offset) query.set("offset", String(params.offset));
  if (params.minPrice) query.set("minPrice", params.minPrice);
  if (params.maxPrice) query.set("maxPrice", params.maxPrice);
  if (params.condition) query.set("condition", params.condition);
  if (params.sort) query.set("sort", params.sort);
  if (params.categoryId) query.set("categoryId", params.categoryId);
  if (params.bestOffer) query.set("bestOffer", "true");

  const res = await fetch(`${ebayApiUrl}?${query}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`eBay search failed: ${text}`);
  }
  return res.json();
}

export async function fetchEbayItem(itemId: string): Promise<EbayItemDetail> {
  const headers = await authHeaders();
  const res = await fetch(`${ebayApiUrl}?action=item&itemId=${encodeURIComponent(itemId)}`, { headers });
  if (!res.ok) throw new Error("Failed to fetch item details");
  return res.json();
}
