export interface EbayItem {
  itemId: string;
  title: string;
  price: { value: string; currency: string };
  marketingPrice?: {
    originalPrice: { value: string; currency: string };
    discountAmount: { value: string; currency: string };
    discountPercentage: string;
  };
  image?: { imageUrl: string };
  additionalImages?: Array<{ imageUrl: string }>;
  condition?: string;
  conditionId?: string;
  seller?: { username: string; feedbackPercentage: string; feedbackScore: number };
  itemWebUrl: string;
  categories?: Array<{ categoryName: string }>;
  shippingOptions?: Array<{ shippingCost: { value: string }; shippingCostType: string }>;
  buyingOptions?: string[];
  _hasDiscount?: boolean;
}

export interface EbayItemDetail extends EbayItem {
  shortDescription?: string;
  description?: string;
  localizedAspects?: Array<{ name: string; value: string }>;
  itemLocation?: { city: string; stateOrProvince: string; country: string };
  returnTerms?: { returnsAccepted: boolean; returnPeriod?: { value: number; unit: string } };
  estimatedAvailabilities?: Array<{ estimatedAvailableQuantity: number; estimatedSoldQuantity: number }>;
  primaryItemGroup?: { itemGroupId: string };
}

export interface EbaySearchResult {
  itemSummaries?: EbayItem[];
  total?: number;
  href?: string;
  next?: string;
}

export interface WatchlistItem {
  id: string;
  user_id: string;
  ebay_item_id: string;
  title: string;
  price: number;
  currency: string;
  image_url: string;
  item_url: string;
  condition: string;
  seller: string;
  seller_feedback: number;
  category: string;
  status: "watching" | "purchased" | "passed";
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Purchase {
  id: string;
  user_id: string;
  watchlist_id: string | null;
  ebay_item_id: string;
  ebay_order_id: string;
  title: string;
  purchase_price: number;
  shipping_cost: number;
  tax: number;
  total_paid: number;
  currency: string;
  image_url: string;
  seller: string;
  condition: string;
  purchase_date: string;
  expected_delivery: string | null;
  status: "ordered" | "shipped" | "delivered" | "returned" | "issue";
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  id: string;
  user_id: string;
  purchase_id: string | null;
  title: string;
  ebay_item_id: string;
  cost_basis: number;
  estimated_value: number;
  condition_received: string;
  condition_notes: string;
  storage_location: string;
  category: string;
  sku: string;
  quantity: number;
  status: "in_stock" | "listed" | "sold" | "returned" | "damaged";
  image_url: string;
  notes: string;
  received_date: string;
  created_at: string;
  updated_at: string;
}

export interface SavedSearch {
  id: string;
  user_id: string;
  name: string;
  keywords: string;
  category_id: string;
  sub_category_id: string;
  min_price: number | null;
  max_price: number | null;
  condition: string;
  sort_order: string;
  jewelry_only: boolean;
  best_offer_only: boolean;
  created_at: string;
}
