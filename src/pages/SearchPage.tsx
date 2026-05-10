import { useState, useEffect, useCallback } from "react";
import {
  Search, SlidersHorizontal, Star, ExternalLink, ShoppingCart, X,
  ChevronLeft, ChevronRight, BookmarkPlus, Tag, HandCoins, ChevronDown,
  MapPin, RotateCcw, Package, AlertCircle, ImageOff, Loader2,
  Save, Bookmark, Trash2, ChevronUp
} from "lucide-react";
import { searchEbay, fetchEbayItem } from "../lib/ebay";
import type { EbayItem, EbayItemDetail, SavedSearch } from "../lib/types";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

const JEWELRY_CATEGORY_ID = "281";

const CONDITION_OPTIONS = [
  { value: "all", label: "Any Condition" },
  { value: "1000", label: "New" },
  { value: "1500", label: "New other (see details)" },
  { value: "2000", label: "Manufacturer refurbished" },
  { value: "2500", label: "Seller refurbished" },
  { value: "3000", label: "Used" },
  { value: "4000", label: "Very Good" },
  { value: "5000", label: "Good" },
  { value: "6000", label: "Acceptable" },
  { value: "7000", label: "For parts or not working" },
];

const SORT_OPTIONS = [
  { value: "BEST_MATCH", label: "Best Match" },
  { value: "PRICE", label: "Price: Low to High" },
  { value: "-PRICE", label: "Price: High to Low" },
  { value: "NEWLY_LISTED", label: "Newly Listed" },
  { value: "-WATCH_COUNT", label: "Most Watched" },
];

const JEWELRY_SUBCATEGORIES = [
  { id: "", label: "All Jewelry" },
  { id: "10968", label: "Necklaces & Pendants" },
  { id: "10987", label: "Rings" },
  { id: "10978", label: "Bracelets" },
  { id: "10985", label: "Earrings" },
  { id: "10977", label: "Brooches & Pins" },
  { id: "164309", label: "Loose Diamonds" },
  { id: "15994", label: "Watches" },
];

export default function SearchPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<EbayItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Filters
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [condition, setCondition] = useState("all");
  const [sort, setSort] = useState("BEST_MATCH");
  const [jewelryOnly, setJewelryOnly] = useState(true);
  const [subCategory, setSubCategory] = useState("");
  const [bestOfferOnly, setBestOfferOnly] = useState(false);

  // Item detail modal
  const [selectedItem, setSelectedItem] = useState<EbayItemDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  // Save state
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");

  // Saved searches
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [showSavedSearches, setShowSavedSearches] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveSearchName, setSaveSearchName] = useState("");
  const [savingSearch, setSavingSearch] = useState(false);
  const [deletingSearchId, setDeletingSearchId] = useState<string | null>(null);

  const LIMIT = 20;

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  const loadSavedSearches = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("saved_searches")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setSavedSearches(data as SavedSearch[]);
  }, [user]);

  useEffect(() => {
    loadSavedSearches();
  }, [loadSavedSearches]);

  async function saveCurrentSearch() {
    if (!user || !saveSearchName.trim() || !query.trim()) return;
    setSavingSearch(true);
    const { error } = await supabase.from("saved_searches").insert({
      user_id: user.id,
      name: saveSearchName.trim(),
      keywords: query.trim(),
      category_id: jewelryOnly ? (subCategory || JEWELRY_CATEGORY_ID) : "",
      sub_category_id: subCategory,
      min_price: minPrice ? parseFloat(minPrice) : null,
      max_price: maxPrice ? parseFloat(maxPrice) : null,
      condition,
      sort_order: sort,
      jewelry_only: jewelryOnly,
      best_offer_only: bestOfferOnly,
    });
    setSavingSearch(false);
    if (!error) {
      setSaveSearchName("");
      setShowSaveForm(false);
      showToast("Search saved!");
      loadSavedSearches();
    } else {
      showToast("Error saving search");
    }
  }

  async function deleteSavedSearch(id: string) {
    setDeletingSearchId(id);
    await supabase.from("saved_searches").delete().eq("id", id);
    setDeletingSearchId(null);
    setSavedSearches(s => s.filter(x => x.id !== id));
  }

  function applySavedSearch(s: SavedSearch) {
    setQuery(s.keywords);
    setCondition(s.condition);
    setSort(s.sort_order);
    setMinPrice(s.min_price != null ? String(s.min_price) : "");
    setMaxPrice(s.max_price != null ? String(s.max_price) : "");
    setJewelryOnly((s as any).jewelry_only ?? true);
    setBestOfferOnly((s as any).best_offer_only ?? false);
    setSubCategory((s as any).sub_category_id ?? "");
    setShowSavedSearches(false);
    showToast(`Loaded "${s.name}"`);
  }

  async function doSearch(p = 0) {
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    try {
      const catId = jewelryOnly ? (subCategory || JEWELRY_CATEGORY_ID) : undefined;
      const data = await searchEbay({
        keywords: query,
        limit: LIMIT,
        offset: p * LIMIT,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        condition: condition !== "all" ? condition : undefined,
        sort,
        categoryId: catId,
        bestOffer: bestOfferOnly || undefined,
      });
      setResults(data.itemSummaries ?? []);
      setTotal(data.total ?? 0);
      setPage(p);
    } catch (e) {
      setError(`Search failed: ${e instanceof Error ? e.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  }

  async function openDetail(item: EbayItem) {
    setSelectedItem(null);
    setActiveImage(0);
    setDetailLoading(true);
    try {
      const detail = await fetchEbayItem(item.itemId);
      setSelectedItem(detail);
    } catch {
      setSelectedItem(item as EbayItemDetail);
    } finally {
      setDetailLoading(false);
    }
  }

  async function saveToWatchlist(item: EbayItem, e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!user) return;
    setSavingId(item.itemId);
    const { error } = await supabase.from("watchlist").insert({
      user_id: user.id,
      ebay_item_id: item.itemId,
      title: item.title,
      price: parseFloat(item.price?.value ?? "0"),
      currency: item.price?.currency ?? "USD",
      image_url: item.image?.imageUrl ?? "",
      item_url: item.itemWebUrl ?? "",
      condition: item.condition ?? "",
      seller: item.seller?.username ?? "",
      seller_feedback: parseFloat(item.seller?.feedbackPercentage ?? "0"),
      category: item.categories?.[0]?.categoryName ?? "",
      status: "watching",
    });
    setSavingId(null);
    if (!error) {
      setSavedIds(s => new Set([...s, item.itemId]));
      showToast("Saved to watchlist!");
    } else {
      showToast("Error saving item");
    }
  }

  async function addToPurchases(item: EbayItem, e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!user) return;
    const { error } = await supabase.from("purchases").insert({
      user_id: user.id,
      ebay_item_id: item.itemId,
      title: item.title,
      purchase_price: parseFloat(item.price?.value ?? "0"),
      shipping_cost: parseFloat(item.shippingOptions?.[0]?.shippingCost?.value ?? "0"),
      tax: 0,
      currency: item.price?.currency ?? "USD",
      image_url: item.image?.imageUrl ?? "",
      seller: item.seller?.username ?? "",
      condition: item.condition ?? "",
      status: "ordered",
    });
    if (!error) showToast("Added to purchases!");
    else showToast("Error adding purchase");
  }

  const totalPages = Math.ceil(total / LIMIT);
  const allImages = selectedItem
    ? [
        ...(selectedItem.image ? [selectedItem.image.imageUrl] : []),
        ...(selectedItem.additionalImages?.map(i => i.imageUrl) ?? []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Search eBay</h1>
          <p className="text-gray-500 mt-1">Find jewelry & items, compare prices, save to watchlist</p>
        </div>

        {/* Saved searches button */}
        <div className="relative shrink-0">
          <button
            onClick={() => setShowSavedSearches(!showSavedSearches)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors
              ${showSavedSearches
                ? "bg-amber-500/10 border-amber-500/40 text-amber-400"
                : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white hover:border-gray-600"}`}
          >
            <Bookmark className="w-4 h-4" />
            <span className="hidden sm:inline">Saved Searches</span>
            {savedSearches.length > 0 && (
              <span className="bg-amber-500 text-black text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                {savedSearches.length}
              </span>
            )}
            {showSavedSearches ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showSavedSearches && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl shadow-black/50 z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-800">
                <p className="text-white font-semibold text-sm">Saved Searches</p>
                <p className="text-gray-500 text-xs mt-0.5">Click to load filters & keywords</p>
              </div>
              {savedSearches.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <Bookmark className="w-8 h-8 text-gray-700 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm">No saved searches yet</p>
                  <p className="text-gray-600 text-xs mt-1">Run a search and click "Save Search"</p>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  {savedSearches.map(s => (
                    <div
                      key={s.id}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-gray-800 transition-colors group border-b border-gray-800/50 last:border-0"
                    >
                      <button
                        onClick={() => applySavedSearch(s)}
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="text-white text-sm font-medium truncate">{s.name}</p>
                        <p className="text-gray-500 text-xs truncate mt-0.5">"{s.keywords}"</p>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {(s as any).jewelry_only && (
                            <span className="text-xs px-1.5 py-0.5 bg-blue-500/10 text-blue-400 rounded">Jewelry</span>
                          )}
                          {(s as any).best_offer_only && (
                            <span className="text-xs px-1.5 py-0.5 bg-green-500/10 text-green-400 rounded">Best Offer</span>
                          )}
                          {s.condition !== "all" && (
                            <span className="text-xs px-1.5 py-0.5 bg-gray-700 text-gray-300 rounded">
                              {CONDITION_OPTIONS.find(o => o.value === s.condition)?.label ?? s.condition}
                            </span>
                          )}
                          {(s.min_price != null || s.max_price != null) && (
                            <span className="text-xs px-1.5 py-0.5 bg-gray-700 text-gray-300 rounded">
                              ${s.min_price ?? 0}–${s.max_price ?? "∞"}
                            </span>
                          )}
                        </div>
                      </button>
                      <button
                        onClick={() => deleteSavedSearch(s.id)}
                        disabled={deletingSearchId === s.id}
                        className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-400/10 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                      >
                        {deletingSearchId === s.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Search bar */}
      <div className="flex gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === "Enter" && doSearch(0)}
            placeholder="Search listings..."
            className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`px-4 rounded-xl border transition-colors flex items-center gap-2 font-medium text-sm shrink-0
            ${showFilters ? "bg-blue-500/10 border-blue-500 text-blue-400" : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white hover:border-gray-600"}`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="hidden sm:inline">Filters</span>
        </button>
        <button
          onClick={() => doSearch(0)}
          disabled={loading || !query.trim()}
          className="px-6 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          Search
        </button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          {/* Jewelry toggle + subcategory */}
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <div
                onClick={() => setJewelryOnly(!jewelryOnly)}
                className={`w-10 h-5 rounded-full transition-colors relative ${jewelryOnly ? "bg-blue-500" : "bg-gray-700"}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${jewelryOnly ? "translate-x-5" : "translate-x-0.5"}`} />
              </div>
              <span className="text-sm text-gray-300 font-medium">Jewelry & Watches only</span>
            </label>
          </div>

          {jewelryOnly && (
            <div className="flex flex-wrap gap-2">
              {JEWELRY_SUBCATEGORIES.map(s => (
                <button
                  key={s.id}
                  onClick={() => setSubCategory(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors
                    ${subCategory === s.id ? "bg-blue-500/10 border-blue-500 text-blue-400" : "bg-gray-800 border-gray-700 text-gray-400 hover:text-white"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Min Price ($)</label>
              <input
                type="number"
                value={minPrice}
                onChange={e => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Max Price ($)</label>
              <input
                type="number"
                value={maxPrice}
                onChange={e => setMaxPrice(e.target.value)}
                placeholder="Any"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Condition</label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
              >
                {CONDITION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Sort By</label>
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
              >
                {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          {/* Best Offer toggle */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setBestOfferOnly(!bestOfferOnly)}
              className={`w-10 h-5 rounded-full transition-colors relative ${bestOfferOnly ? "bg-green-500" : "bg-gray-700"}`}
            >
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${bestOfferOnly ? "translate-x-5" : "translate-x-0.5"}`} />
            </div>
            <div>
              <span className="text-sm text-gray-300 font-medium flex items-center gap-1.5">
                <HandCoins className="w-3.5 h-3.5 text-green-400" />
                Best Offer listings only
              </span>
              <span className="text-xs text-gray-500">Only show items where seller accepts offers</span>
            </div>
          </label>

          <div className="flex items-center justify-between pt-1 border-t border-gray-800">
            <button
              onClick={() => { setMinPrice(""); setMaxPrice(""); setCondition("all"); setSort("BEST_MATCH"); setBestOfferOnly(false); setSubCategory(""); }}
              className="text-gray-500 hover:text-gray-300 text-xs flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3" /> Reset all filters
            </button>

            {/* Save search */}
            <div className="flex items-center gap-2">
              {showSaveForm ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={saveSearchName}
                    onChange={e => setSaveSearchName(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && saveCurrentSearch()}
                    placeholder="Name this search..."
                    autoFocus
                    className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-white text-xs w-44 focus:outline-none focus:border-amber-500 transition-colors placeholder-gray-600"
                  />
                  <button
                    onClick={saveCurrentSearch}
                    disabled={savingSearch || !saveSearchName.trim() || !query.trim()}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                  >
                    {savingSearch ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    Save
                  </button>
                  <button
                    onClick={() => { setShowSaveForm(false); setSaveSearchName(""); }}
                    className="text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowSaveForm(true)}
                  disabled={!query.trim()}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-amber-400 text-xs font-medium rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Save className="w-3 h-3" />
                  Save Search
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Active filter chips */}
      {(jewelryOnly || bestOfferOnly || condition !== "all" || minPrice || maxPrice) && (
        <div className="flex flex-wrap gap-2">
          {jewelryOnly && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-xs font-medium">
              Jewelry & Watches
            </span>
          )}
          {bestOfferOnly && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 border border-green-500/20 rounded-full text-green-400 text-xs font-medium">
              <HandCoins className="w-3 h-3" /> Best Offer
            </span>
          )}
          {condition !== "all" && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-800 border border-gray-700 rounded-full text-gray-300 text-xs font-medium">
              {CONDITION_OPTIONS.find(o => o.value === condition)?.label}
            </span>
          )}
          {(minPrice || maxPrice) && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-800 border border-gray-700 rounded-full text-gray-300 text-xs font-medium">
              ${minPrice || "0"} – ${maxPrice || "∞"}
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-950 border border-red-800 rounded-xl px-5 py-4 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && results.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-gray-500 text-sm">{total.toLocaleString()} results</p>
            <span className="text-gray-600 text-sm">Page {page + 1} of {totalPages}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
            {results.map(item => {
              const price = parseFloat(item.price?.value ?? "0");
              const origPrice = item.marketingPrice?.originalPrice
                ? parseFloat(item.marketingPrice.originalPrice.value)
                : null;
              const discPct = item.marketingPrice?.discountPercentage
                ? Math.round(parseFloat(item.marketingPrice.discountPercentage))
                : null;
              const acceptsOffer = item.buyingOptions?.includes("BEST_OFFER");

              return (
                <div
                  key={item.itemId}
                  onClick={() => openDetail(item)}
                  className="bg-gray-900 border border-gray-800 hover:border-gray-600 rounded-xl overflow-hidden flex flex-col transition-all hover:shadow-lg hover:shadow-black/30 cursor-pointer group"
                >
                  <div className="aspect-square bg-gray-800 relative overflow-hidden">
                    {item.image?.imageUrl ? (
                      <img
                        src={item.image.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageOff className="w-10 h-10 text-gray-700" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                      {discPct && (
                        <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Tag className="w-2.5 h-2.5" /> -{discPct}%
                        </span>
                      )}
                      {item._hasDiscount && !discPct && (
                        <span className="bg-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                          SALE
                        </span>
                      )}
                      {acceptsOffer && (
                        <span className="bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <HandCoins className="w-2.5 h-2.5" /> Offer
                        </span>
                      )}
                    </div>
                    {item.condition && (
                      <span className="absolute top-2 right-2 bg-gray-900/80 text-gray-300 text-xs px-2 py-0.5 rounded-full backdrop-blur-sm">
                        {item.condition}
                      </span>
                    )}
                  </div>
                  <div className="p-4 flex flex-col flex-1">
                    <p className="text-white text-sm font-medium line-clamp-2 flex-1 leading-snug">{item.title}</p>
                    <div className="mt-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-green-400 font-bold text-lg">${price.toFixed(2)}</span>
                        {origPrice && (
                          <span className="text-gray-500 text-sm line-through">${origPrice.toFixed(2)}</span>
                        )}
                      </div>
                      {item.shippingOptions?.[0]?.shippingCost && (
                        <p className="text-gray-500 text-xs mt-0.5">
                          {parseFloat(item.shippingOptions[0].shippingCost.value) === 0
                            ? "Free shipping"
                            : `+ $${parseFloat(item.shippingOptions[0].shippingCost.value).toFixed(2)} shipping`}
                        </p>
                      )}
                    </div>
                    {item.seller && (
                      <p className="text-gray-600 text-xs mt-1 truncate">{item.seller.username} · {item.seller.feedbackPercentage}%</p>
                    )}
                    <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={e => saveToWatchlist(item, e)}
                        disabled={savingId === item.itemId || savedIds.has(item.itemId)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 bg-yellow-400/10 border-yellow-400/20 text-yellow-400 hover:bg-yellow-400/20"
                      >
                        <Star className="w-3.5 h-3.5" />
                        {savedIds.has(item.itemId) ? "Saved" : "Watch"}
                      </button>
                      <button
                        onClick={e => addToPurchases(item, e)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border transition-colors bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Buy
                      </button>
                      <a
                        href={item.itemWebUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button onClick={() => doSearch(page - 1)} disabled={page === 0}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-gray-400 text-sm">Page {page + 1} of {totalPages}</span>
              <button onClick={() => doSearch(page + 1)} disabled={page >= totalPages - 1}
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      {!loading && results.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <Search className="w-12 h-12 text-gray-700 mb-4" />
          <p className="text-white font-medium">Search eBay listings</p>
          <p className="text-gray-500 text-sm mt-1">Use filters to narrow by jewelry type, condition, price, or Best Offer</p>
          {savedSearches.length > 0 && (
            <button
              onClick={() => setShowSavedSearches(true)}
              className="mt-4 flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-xl text-amber-400 text-sm font-medium transition-colors"
            >
              <Bookmark className="w-4 h-4" />
              Load a saved search
            </button>
          )}
        </div>
      )}

      {/* Item Detail Modal */}
      {(detailLoading || selectedItem) && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
          onClick={() => { setSelectedItem(null); setDetailLoading(false); }}
        >
          <div
            className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-4xl my-8 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {detailLoading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
              </div>
            ) : selectedItem && (
              <>
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
                  <h2 className="text-white font-semibold text-sm line-clamp-1 flex-1 mr-4">{selectedItem.title}</h2>
                  <button onClick={() => setSelectedItem(null)} className="text-gray-500 hover:text-white transition-colors shrink-0">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
                  <div className="p-6 space-y-3">
                    <div className="aspect-square bg-gray-800 rounded-xl overflow-hidden relative">
                      {allImages.length > 0 ? (
                        <img src={allImages[activeImage]} alt={selectedItem.title} className="w-full h-full object-contain" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageOff className="w-12 h-12 text-gray-700" />
                        </div>
                      )}
                      {allImages.length > 1 && (
                        <>
                          <button onClick={() => setActiveImage(i => Math.max(0, i - 1))} disabled={activeImage === 0}
                            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center text-white hover:bg-black/80 transition-colors disabled:opacity-30">
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button onClick={() => setActiveImage(i => Math.min(allImages.length - 1, i + 1))} disabled={activeImage === allImages.length - 1}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center text-white hover:bg-black/80 transition-colors disabled:opacity-30">
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <span className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                            {activeImage + 1} / {allImages.length}
                          </span>
                        </>
                      )}
                    </div>
                    {allImages.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {allImages.map((img, i) => (
                          <button key={i} onClick={() => setActiveImage(i)}
                            className={`shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors ${activeImage === i ? "border-blue-500" : "border-transparent"}`}>
                            <img src={img} alt="" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh] lg:border-l border-gray-800">
                    <div>
                      {(() => {
                        const price = parseFloat(selectedItem.price?.value ?? "0");
                        const origPrice = selectedItem.marketingPrice?.originalPrice
                          ? parseFloat(selectedItem.marketingPrice.originalPrice.value) : null;
                        const discPct = selectedItem.marketingPrice?.discountPercentage
                          ? Math.round(parseFloat(selectedItem.marketingPrice.discountPercentage)) : null;
                        const acceptsOffer = selectedItem.buyingOptions?.includes("BEST_OFFER");
                        return (
                          <>
                            <div className="flex items-baseline gap-3">
                              <span className="text-3xl font-bold text-green-400">${price.toFixed(2)}</span>
                              {origPrice && <span className="text-gray-500 text-lg line-through">${origPrice.toFixed(2)}</span>}
                              {discPct && <span className="bg-red-500 text-white text-sm font-bold px-2 py-0.5 rounded-full">-{discPct}%</span>}
                            </div>
                            <div className="flex flex-wrap gap-2 mt-2">
                              {acceptsOffer && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-500/10 border border-green-500/20 text-green-400 text-sm font-medium rounded-full">
                                  <HandCoins className="w-3.5 h-3.5" /> Seller Accepts Offers
                                </span>
                              )}
                              {selectedItem.buyingOptions?.includes("FIXED_PRICE") && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-800 border border-gray-700 text-gray-300 text-sm rounded-full">
                                  Buy It Now
                                </span>
                              )}
                            </div>
                          </>
                        );
                      })()}
                    </div>

                    {selectedItem.shippingOptions?.[0] && (
                      <div className="flex items-center gap-2 text-sm">
                        <Package className="w-4 h-4 text-gray-500 shrink-0" />
                        <span className="text-gray-300">
                          {parseFloat(selectedItem.shippingOptions[0].shippingCost?.value ?? "0") === 0
                            ? "Free shipping"
                            : `$${parseFloat(selectedItem.shippingOptions[0].shippingCost.value).toFixed(2)} shipping`}
                        </span>
                      </div>
                    )}

                    {selectedItem.itemLocation && (
                      <div className="flex items-center gap-2 text-sm text-gray-400">
                        <MapPin className="w-4 h-4 shrink-0" />
                        {[selectedItem.itemLocation.city, selectedItem.itemLocation.stateOrProvince, selectedItem.itemLocation.country].filter(Boolean).join(", ")}
                      </div>
                    )}

                    {selectedItem.condition && (
                      <div>
                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Condition</div>
                        <span className="inline-block px-2.5 py-1 bg-gray-800 text-gray-200 text-sm rounded-lg">{selectedItem.condition}</span>
                      </div>
                    )}

                    {selectedItem.seller && (
                      <div className="bg-gray-800 rounded-xl p-4">
                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Seller</div>
                        <div className="text-white font-medium">{selectedItem.seller.username}</div>
                        <div className="text-gray-400 text-sm mt-0.5">
                          {selectedItem.seller.feedbackPercentage}% positive · {selectedItem.seller.feedbackScore?.toLocaleString()} reviews
                        </div>
                      </div>
                    )}

                    {selectedItem.returnTerms && (
                      <div className="flex items-center gap-2 text-sm">
                        <RotateCcw className="w-4 h-4 text-gray-500 shrink-0" />
                        <span className={selectedItem.returnTerms.returnsAccepted ? "text-green-400" : "text-gray-500"}>
                          {selectedItem.returnTerms.returnsAccepted
                            ? `Returns accepted${selectedItem.returnTerms.returnPeriod ? ` (${selectedItem.returnTerms.returnPeriod.value} ${selectedItem.returnTerms.returnPeriod.unit.toLowerCase()})` : ""}`
                            : "No returns"}
                        </span>
                      </div>
                    )}

                    {selectedItem.localizedAspects && selectedItem.localizedAspects.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Item Specifics</div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                          {selectedItem.localizedAspects.map((a, i) => (
                            <div key={i} className="text-sm">
                              <div className="text-gray-500 text-xs">{a.name}</div>
                              <div className="text-gray-200">{a.value}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {(selectedItem.shortDescription || selectedItem.description) && (
                      <div>
                        <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Description</div>
                        <div className="text-gray-300 text-sm leading-relaxed bg-gray-800 rounded-xl p-4 max-h-48 overflow-y-auto whitespace-pre-wrap">
                          {selectedItem.shortDescription || selectedItem.description}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3 pt-2 sticky bottom-0 bg-gray-900 pb-1">
                      <button
                        onClick={() => saveToWatchlist(selectedItem)}
                        disabled={savingId === selectedItem.itemId || savedIds.has(selectedItem.itemId)}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border transition-colors disabled:opacity-50 bg-yellow-400/10 border-yellow-400/20 text-yellow-400 hover:bg-yellow-400/20"
                      >
                        <Star className="w-4 h-4" />
                        {savedIds.has(selectedItem.itemId) ? "Saved" : "Add to Watchlist"}
                      </button>
                      <button
                        onClick={() => addToPurchases(selectedItem)}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border transition-colors bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        Log as Bought
                      </button>
                      <a
                        href={selectedItem.itemWebUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-11 h-11 flex items-center justify-center rounded-xl border border-gray-700 text-gray-400 hover:text-white hover:border-gray-500 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-800 border border-gray-700 text-white text-sm px-5 py-3 rounded-xl shadow-xl z-50 flex items-center gap-2">
          <BookmarkPlus className="w-4 h-4 text-blue-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
