import { useEffect, useState } from "react";
import { ShoppingBag, Plus, Trash2, Package, X, Download, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import type { Purchase } from "../lib/types";

const ebayApiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ebay-api`;

const STATUS_OPTIONS = ["ordered", "shipped", "delivered", "returned", "issue"] as const;
const statusStyles: Record<string, string> = {
  ordered: "bg-yellow-400/10 text-yellow-400 border-yellow-400/20",
  shipped: "bg-blue-400/10 text-blue-400 border-blue-400/20",
  delivered: "bg-green-400/10 text-green-400 border-green-400/20",
  returned: "bg-gray-400/10 text-gray-400 border-gray-400/20",
  issue: "bg-red-400/10 text-red-400 border-red-400/20",
};

const emptyForm = {
  ebay_item_id: "",
  ebay_order_id: "",
  title: "",
  purchase_price: "",
  shipping_cost: "",
  tax: "",
  currency: "USD",
  image_url: "",
  seller: "",
  condition: "",
  purchase_date: new Date().toISOString().split("T")[0],
  expected_delivery: "",
  status: "ordered" as const,
  notes: "",
};

export default function PurchasesPage() {
  const { user } = useAuth();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"all" | typeof STATUS_OPTIONS[number]>("all");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [ebayConnected, setEbayConnected] = useState(false);

  useEffect(() => {
    load();
    if (user) {
      supabase.from("ebay_tokens").select("user_id").eq("user_id", user.id).maybeSingle()
        .then(({ data }) => setEbayConnected(!!data));
    }
  }, [user]);

  async function load() {
    if (!user) return;
    const { data } = await supabase
      .from("purchases")
      .select("*")
      .eq("user_id", user.id)
      .order("purchase_date", { ascending: false });
    setPurchases(data ?? []);
    setLoading(false);
  }

  async function savePurchase() {
    if (!user || !form.title) return;
    setSaving(true);
    const { error } = await supabase.from("purchases").insert({
      user_id: user.id,
      ebay_item_id: form.ebay_item_id,
      ebay_order_id: form.ebay_order_id,
      title: form.title,
      purchase_price: parseFloat(form.purchase_price) || 0,
      shipping_cost: parseFloat(form.shipping_cost) || 0,
      tax: parseFloat(form.tax) || 0,
      currency: form.currency,
      image_url: form.image_url,
      seller: form.seller,
      condition: form.condition,
      purchase_date: form.purchase_date,
      expected_delivery: form.expected_delivery || null,
      status: form.status,
      notes: form.notes,
    });
    if (!error) {
      setShowForm(false);
      setForm(emptyForm);
      load();
    }
    setSaving(false);
  }

  async function updateStatus(id: string, status: Purchase["status"]) {
    await supabase.from("purchases").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    setPurchases(prev => prev.map(p => p.id === id ? { ...p, status } : p));
  }

  async function deletePurchase(id: string) {
    await supabase.from("purchases").delete().eq("id", id);
    setPurchases(prev => prev.filter(p => p.id !== id));
  }

  async function addToInventory(purchase: Purchase) {
    setMovingId(purchase.id);
    const { error } = await supabase.from("inventory").insert({
      user_id: user!.id,
      purchase_id: purchase.id,
      title: purchase.title,
      ebay_item_id: purchase.ebay_item_id,
      cost_basis: purchase.total_paid ?? purchase.purchase_price,
      estimated_value: purchase.total_paid ?? purchase.purchase_price,
      condition_received: purchase.condition,
      image_url: purchase.image_url,
      received_date: new Date().toISOString().split("T")[0],
      status: "in_stock",
    });
    if (!error) await updateStatus(purchase.id, "delivered");
    setMovingId(null);
  }

  async function importFromEbay() {
    if (!user) return;
    setImporting(true);
    setImportResult(null);
    try {
      const session = (await supabase.auth.getSession()).data.session;
      if (!session) throw new Error("Not logged in");

      const res = await fetch(`${ebayApiUrl}?action=orders&limit=50`, {
        headers: { "Authorization": `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to fetch orders");

      const orders: Array<Record<string, unknown>> = data.orders ?? [];
      if (orders.length === 0) {
        setImportResult("No orders found on your eBay account.");
        return;
      }

      let imported = 0;
      for (const order of orders) {
        const lineItems = (order.lineItems as Array<Record<string, unknown>>) ?? [];
        for (const item of lineItems) {
          const ebayOrderId = String(order.orderId ?? "");
          const ebayItemId = String((item.legacyItemId ?? item.lineItemId) ?? "");
          const title = String(item.title ?? "Unknown Item");
          const priceObj = (item.lineItemCost ?? item.appliedPromotions) as Record<string, unknown> | undefined;
          const priceVal = priceObj ? parseFloat(String(priceObj.value ?? "0")) : 0;
          const imageUrl = String((item.image as Record<string, unknown> | undefined)?.imageUrl ?? "");

          const priceSummary = (order.pricingSummary as Record<string, unknown>) ?? {};
          const shippingVal = parseFloat(String((priceSummary.deliveryCost as Record<string, unknown> | undefined)?.value ?? "0"));
          const taxVal = parseFloat(String((priceSummary.tax as Record<string, unknown> | undefined)?.value ?? "0"));

          const createdAt = String(order.creationDate ?? new Date().toISOString());
          const purchaseDate = createdAt.split("T")[0];

          const fulfillments = (order.fulfillmentStartInstructions as Array<Record<string, unknown>>) ?? [];
          const shipByDate = fulfillments[0]
            ? String((fulfillments[0].maxEstimatedDeliveryAddress as Record<string, unknown> | undefined) ?? "")
            : null;

          const ebayStatus = String(order.orderFulfillmentStatus ?? "NOT_STARTED");
          const statusMap: Record<string, Purchase["status"]> = {
            "NOT_STARTED": "ordered",
            "IN_PROGRESS": "shipped",
            "FULFILLED": "delivered",
          };
          const status: Purchase["status"] = statusMap[ebayStatus] ?? "ordered";

          // Skip if already imported (same ebay_order_id + item)
          const { data: existing } = await supabase
            .from("purchases")
            .select("id")
            .eq("user_id", user.id)
            .eq("ebay_order_id", ebayOrderId)
            .eq("ebay_item_id", ebayItemId)
            .maybeSingle();
          if (existing) continue;

          await supabase.from("purchases").insert({
            user_id: user.id,
            ebay_order_id: ebayOrderId,
            ebay_item_id: ebayItemId,
            title,
            purchase_price: priceVal,
            shipping_cost: shippingVal,
            tax: taxVal,
            currency: "USD",
            image_url: imageUrl,
            purchase_date: purchaseDate,
            expected_delivery: shipByDate ?? null,
            status,
            notes: "Imported from eBay",
          });
          imported++;
        }
      }

      setImportResult(`Imported ${imported} new order${imported !== 1 ? "s" : ""} from eBay.`);
      load();
    } catch (err) {
      setImportResult(`Error: ${String(err)}`);
    } finally {
      setImporting(false);
    }
  }

  const filtered = filter === "all" ? purchases : purchases.filter(p => p.status === filter);
  const totalSpent = purchases.reduce((s, p) => s + (p.total_paid ?? 0), 0);

  function f(v: string) { return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(prev => ({ ...prev, [v]: e.target.value })); }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Purchases</h1>
          <p className="text-gray-500 mt-1">{purchases.length} orders · Total spent: <span className="text-white font-semibold">${totalSpent.toFixed(2)}</span></p>
        </div>
        <div className="flex items-center gap-2">
          {ebayConnected && (
            <button
              onClick={importFromEbay}
              disabled={importing}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 hover:text-white font-semibold rounded-xl text-sm transition-colors disabled:opacity-50"
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {importing ? "Importing..." : "Import from eBay"}
            </button>
          )}
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-xl text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Log Purchase
          </button>
        </div>
      </div>

      {/* Import result banner */}
      {importResult && (
        <div className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${importResult.startsWith("Error") ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-green-500/10 border-green-500/20 text-green-400"}`}>
          <span>{importResult}</span>
          <button onClick={() => setImportResult(null)} className="shrink-0 opacity-60 hover:opacity-100 transition-opacity">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add form */}
      {showForm && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-white font-semibold">Log New Purchase</h2>
            <button onClick={() => setShowForm(false)} className="text-gray-500 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Item Title *</label>
              <input value={form.title} onChange={f("title")} placeholder="What did you buy?" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">eBay Item ID</label>
              <input value={form.ebay_item_id} onChange={f("ebay_item_id")} placeholder="e.g. 123456789012" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">eBay Order ID</label>
              <input value={form.ebay_order_id} onChange={f("ebay_order_id")} placeholder="Order number" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Item Price ($)</label>
              <input type="number" value={form.purchase_price} onChange={f("purchase_price")} placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Shipping Cost ($)</label>
              <input type="number" value={form.shipping_cost} onChange={f("shipping_cost")} placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Tax ($)</label>
              <input type="number" value={form.tax} onChange={f("tax")} placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Seller</label>
              <input value={form.seller} onChange={f("seller")} placeholder="Seller username" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Condition</label>
              <input value={form.condition} onChange={f("condition")} placeholder="New, Used, etc." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Purchase Date</label>
              <input type="date" value={form.purchase_date} onChange={f("purchase_date")} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Expected Delivery</label>
              <input type="date" value={form.expected_delivery} onChange={f("expected_delivery")} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Status</label>
              <select value={form.status} onChange={f("status")} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Image URL</label>
              <input value={form.image_url} onChange={f("image_url")} placeholder="https://..." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Notes</label>
              <textarea value={form.notes} onChange={f("notes")} rows={2} placeholder="Any notes about this purchase..." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors resize-none" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={savePurchase} disabled={saving || !form.title} className="px-5 py-2 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-lg text-sm transition-colors disabled:opacity-50">
              {saving ? "Saving..." : "Save Purchase"}
            </button>
            <button onClick={() => { setShowForm(false); setForm(emptyForm); }} className="px-5 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium rounded-lg text-sm transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {(["all", ...STATUS_OPTIONS] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors capitalize
              ${filter === f ? "bg-blue-500/10 border-blue-500 text-blue-400" : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white"}`}
          >
            {f} {f !== "all" && <span className="ml-1 text-xs opacity-60">{purchases.filter(p => p.status === f).length}</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <ShoppingBag className="w-12 h-12 text-gray-700 mb-4" />
          <p className="text-white font-medium">No purchases yet</p>
          <p className="text-gray-500 text-sm mt-1">Log your eBay orders here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(p => (
            <div key={p.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors">
              <div className="flex gap-4">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.title} className="w-16 h-16 object-cover rounded-lg bg-gray-800 shrink-0" />
                ) : (
                  <div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6 text-gray-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-white font-medium text-sm line-clamp-1 flex-1">{p.title}</p>
                    <button onClick={() => deletePurchase(p.id)} className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    <span className="text-green-400 font-bold">${(p.total_paid ?? p.purchase_price).toFixed(2)}</span>
                    <span className="text-gray-500 text-xs">{p.purchase_date}</span>
                    {p.seller && <span className="text-gray-500 text-xs">by {p.seller}</span>}
                    {p.expected_delivery && <span className="text-gray-500 text-xs">Expected: {p.expected_delivery}</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <select
                      value={p.status}
                      onChange={e => updateStatus(p.id, e.target.value as Purchase["status"])}
                      className={`text-xs px-2 py-1 rounded-lg border font-medium bg-transparent focus:outline-none cursor-pointer ${statusStyles[p.status]}`}
                    >
                      {STATUS_OPTIONS.map(s => <option key={s} value={s} className="bg-gray-900 text-white">{s}</option>)}
                    </select>
                    {(p.status === "delivered" || p.status === "ordered" || p.status === "shipped") && (
                      <button
                        onClick={() => addToInventory(p)}
                        disabled={movingId === p.id}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-orange-400/10 border border-orange-400/20 text-orange-400 hover:bg-orange-400/20 transition-colors disabled:opacity-50"
                      >
                        <Package className="w-3 h-3" />
                        {movingId === p.id ? "Adding..." : "Add to Inventory"}
                      </button>
                    )}
                  </div>
                  {p.notes && <p className="mt-2 text-gray-500 text-xs bg-gray-800 rounded-lg px-3 py-2">{p.notes}</p>}
                </div>
              </div>
              <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-800 text-xs text-gray-500">
                <span>Item: ${p.purchase_price.toFixed(2)}</span>
                <span>Ship: ${p.shipping_cost.toFixed(2)}</span>
                <span>Tax: ${p.tax.toFixed(2)}</span>
                <span className="font-medium text-white">Total: ${(p.total_paid ?? p.purchase_price).toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
