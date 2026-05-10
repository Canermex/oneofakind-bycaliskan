import { useEffect, useState } from "react";
import { Package, Plus, Trash2, X, TrendingUp, BarChart3, CreditCard as Edit2, Check } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import type { InventoryItem } from "../lib/types";

const STATUS_OPTIONS = ["in_stock", "listed", "sold", "returned", "damaged"] as const;
const statusStyles: Record<string, string> = {
  in_stock: "bg-green-400/10 text-green-400 border-green-400/20",
  listed: "bg-blue-400/10 text-blue-400 border-blue-400/20",
  sold: "bg-gray-400/10 text-gray-400 border-gray-400/20",
  returned: "bg-yellow-400/10 text-yellow-400 border-yellow-400/20",
  damaged: "bg-red-400/10 text-red-400 border-red-400/20",
};

const emptyForm = {
  title: "",
  ebay_item_id: "",
  cost_basis: "",
  estimated_value: "",
  condition_received: "as_described",
  condition_notes: "",
  storage_location: "",
  category: "",
  sku: "",
  quantity: "1",
  status: "in_stock" as const,
  image_url: "",
  notes: "",
  received_date: new Date().toISOString().split("T")[0],
};

export default function InventoryPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"all" | typeof STATUS_OPTIONS[number]>("all");
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const [newValue, setNewValue] = useState("");

  useEffect(() => { load(); }, [user]);

  async function load() {
    if (!user) return;
    const { data } = await supabase
      .from("inventory")
      .select("*")
      .eq("user_id", user.id)
      .order("received_date", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  }

  async function saveItem() {
    if (!user || !form.title) return;
    setSaving(true);
    const { error } = await supabase.from("inventory").insert({
      user_id: user.id,
      title: form.title,
      ebay_item_id: form.ebay_item_id,
      cost_basis: parseFloat(form.cost_basis) || 0,
      estimated_value: parseFloat(form.estimated_value) || 0,
      condition_received: form.condition_received,
      condition_notes: form.condition_notes,
      storage_location: form.storage_location,
      category: form.category,
      sku: form.sku,
      quantity: parseInt(form.quantity) || 1,
      status: form.status,
      image_url: form.image_url,
      notes: form.notes,
      received_date: form.received_date,
    });
    if (!error) {
      setShowForm(false);
      setForm(emptyForm);
      load();
    }
    setSaving(false);
  }

  async function updateStatus(id: string, status: InventoryItem["status"]) {
    await supabase.from("inventory").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    setItems(prev => prev.map(i => i.id === id ? { ...i, status } : i));
  }

  async function saveEstimatedValue(id: string) {
    const val = parseFloat(newValue) || 0;
    await supabase.from("inventory").update({ estimated_value: val, updated_at: new Date().toISOString() }).eq("id", id);
    setItems(prev => prev.map(i => i.id === id ? { ...i, estimated_value: val } : i));
    setEditingValue(null);
  }

  async function deleteItem(id: string) {
    await supabase.from("inventory").delete().eq("id", id);
    setItems(prev => prev.filter(i => i.id !== id));
  }

  const filtered = filter === "all" ? items : items.filter(i => i.status === filter);
  const inStock = items.filter(i => i.status === "in_stock" || i.status === "listed");
  const totalCost = inStock.reduce((s, i) => s + (i.cost_basis || 0) * (i.quantity || 1), 0);
  const totalValue = inStock.reduce((s, i) => s + (i.estimated_value || i.cost_basis || 0) * (i.quantity || 1), 0);
  const totalROI = totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0;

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
          <h1 className="text-2xl font-bold text-white">Inventory</h1>
          <p className="text-gray-500 mt-1">{inStock.length} items in stock</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-xl text-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 bg-red-400/10 rounded-lg flex items-center justify-center">
            <BarChart3 className="w-4.5 h-4.5 text-red-400" />
          </div>
          <div>
            <div className="text-gray-500 text-xs">Total Cost Basis</div>
            <div className="text-white font-bold">${totalCost.toFixed(2)}</div>
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 bg-teal-400/10 rounded-lg flex items-center justify-center">
            <TrendingUp className="w-4.5 h-4.5 text-teal-400" />
          </div>
          <div>
            <div className="text-gray-500 text-xs">Estimated Value</div>
            <div className="text-white font-bold">${totalValue.toFixed(2)}</div>
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${totalROI >= 0 ? "bg-green-400/10" : "bg-red-400/10"}`}>
            <TrendingUp className={`w-4.5 h-4.5 ${totalROI >= 0 ? "text-green-400" : "text-red-400"}`} />
          </div>
          <div>
            <div className="text-gray-500 text-xs">Unrealized ROI</div>
            <div className={`font-bold ${totalROI >= 0 ? "text-green-400" : "text-red-400"}`}>
              {totalROI >= 0 ? "+" : ""}{totalROI.toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      {/* Add form */}
      {showForm && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-white font-semibold">Add Inventory Item</h2>
            <button onClick={() => setShowForm(false)} className="text-gray-500 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Item Title *</label>
              <input value={form.title} onChange={f("title")} placeholder="Item name" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Cost Basis ($)</label>
              <input type="number" value={form.cost_basis} onChange={f("cost_basis")} placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Estimated Value ($)</label>
              <input type="number" value={form.estimated_value} onChange={f("estimated_value")} placeholder="0.00" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Condition</label>
              <input value={form.condition_received} onChange={f("condition_received")} placeholder="as_described, poor, etc." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Storage Location</label>
              <input value={form.storage_location} onChange={f("storage_location")} placeholder="Shelf A, Box 3, etc." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Category</label>
              <input value={form.category} onChange={f("category")} placeholder="Electronics, Clothing, etc." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">SKU</label>
              <input value={form.sku} onChange={f("sku")} placeholder="Your internal SKU" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Quantity</label>
              <input type="number" value={form.quantity} onChange={f("quantity")} min="1" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Status</label>
              <select value={form.status} onChange={f("status")} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors">
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Received Date</label>
              <input type="date" value={form.received_date} onChange={f("received_date")} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Image URL</label>
              <input value={form.image_url} onChange={f("image_url")} placeholder="https://..." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Notes</label>
              <textarea value={form.notes} onChange={f("notes")} rows={2} placeholder="Condition notes, issues, etc." className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors resize-none" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={saveItem} disabled={saving || !form.title} className="px-5 py-2 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-lg text-sm transition-colors disabled:opacity-50">
              {saving ? "Saving..." : "Add to Inventory"}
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
            className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors
              ${filter === f ? "bg-blue-500/10 border-blue-500 text-blue-400" : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white"}`}
          >
            {f.replace("_", " ")} {f !== "all" && <span className="ml-1 text-xs opacity-60">{items.filter(i => i.status === f).length}</span>}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <Package className="w-12 h-12 text-gray-700 mb-4" />
          <p className="text-white font-medium">No inventory items</p>
          <p className="text-gray-500 text-sm mt-1">Add items manually or move delivered purchases here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(item => (
            <div key={item.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors">
              <div className="flex gap-4">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.title} className="w-16 h-16 object-cover rounded-lg bg-gray-800 shrink-0" />
                ) : (
                  <div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6 text-gray-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-medium text-sm line-clamp-1">{item.title}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap text-xs text-gray-500">
                        {item.category && <span>{item.category}</span>}
                        {item.storage_location && <span>· {item.storage_location}</span>}
                        {item.sku && <span>· SKU: {item.sku}</span>}
                        {item.quantity > 1 && <span>· Qty: {item.quantity}</span>}
                      </div>
                    </div>
                    <button onClick={() => deleteItem(item.id)} className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-4 mt-3 flex-wrap">
                    <div className="text-xs text-gray-500">
                      Cost: <span className="text-white font-medium">${item.cost_basis.toFixed(2)}</span>
                    </div>
                    <div className="text-xs text-gray-500 flex items-center gap-1">
                      Value:{" "}
                      {editingValue === item.id ? (
                        <span className="flex items-center gap-1">
                          <span className="text-gray-400">$</span>
                          <input
                            type="number"
                            value={newValue}
                            onChange={e => setNewValue(e.target.value)}
                            autoFocus
                            className="w-20 bg-gray-800 border border-blue-500 rounded px-1 py-0.5 text-white text-xs focus:outline-none"
                          />
                          <button onClick={() => saveEstimatedValue(item.id)} className="text-green-400 hover:text-green-300">
                            <Check className="w-3 h-3" />
                          </button>
                          <button onClick={() => setEditingValue(null)} className="text-gray-500 hover:text-gray-300">
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => { setEditingValue(item.id); setNewValue(String(item.estimated_value)); }}
                          className="text-teal-400 font-medium flex items-center gap-0.5 hover:text-teal-300 transition-colors"
                        >
                          ${item.estimated_value.toFixed(2)} <Edit2 className="w-2.5 h-2.5 ml-0.5" />
                        </button>
                      )}
                    </div>
                    {item.cost_basis > 0 && (
                      <div className="text-xs">
                        <span className={item.estimated_value >= item.cost_basis ? "text-green-400" : "text-red-400"}>
                          {item.estimated_value >= item.cost_basis ? "+" : ""}
                          {(((item.estimated_value - item.cost_basis) / item.cost_basis) * 100).toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    <select
                      value={item.status}
                      onChange={e => updateStatus(item.id, e.target.value as InventoryItem["status"])}
                      className={`text-xs px-2 py-1 rounded-lg border font-medium bg-transparent focus:outline-none cursor-pointer ${statusStyles[item.status]}`}
                    >
                      {STATUS_OPTIONS.map(s => <option key={s} value={s} className="bg-gray-900 text-white">{s.replace("_", " ")}</option>)}
                    </select>
                    <span className="text-gray-600 text-xs">Received: {item.received_date}</span>
                  </div>

                  {item.notes && (
                    <p className="mt-2 text-gray-500 text-xs bg-gray-800 rounded-lg px-3 py-2">{item.notes}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
