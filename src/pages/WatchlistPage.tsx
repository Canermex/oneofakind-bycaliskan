import { useEffect, useState } from "react";
import { Star, ExternalLink, Trash2, ShoppingCart, StickyNote, Check, X, Package } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import type { WatchlistItem } from "../lib/types";

const STATUS_OPTIONS = ["watching", "purchased", "passed"] as const;
const statusStyles: Record<string, string> = {
  watching: "bg-yellow-400/10 text-yellow-400 border-yellow-400/20",
  purchased: "bg-green-400/10 text-green-400 border-green-400/20",
  passed: "bg-gray-400/10 text-gray-400 border-gray-400/20",
};

export default function WatchlistPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "watching" | "purchased" | "passed">("all");
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  useEffect(() => { load(); }, [user]);

  async function load() {
    if (!user) return;
    const { data } = await supabase
      .from("watchlist")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setItems(data ?? []);
    setLoading(false);
  }

  async function updateStatus(id: string, status: WatchlistItem["status"]) {
    await supabase.from("watchlist").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    setItems(prev => prev.map(i => i.id === id ? { ...i, status } : i));
  }

  async function saveNote(id: string) {
    await supabase.from("watchlist").update({ notes: noteText, updated_at: new Date().toISOString() }).eq("id", id);
    setItems(prev => prev.map(i => i.id === id ? { ...i, notes: noteText } : i));
    setEditingNote(null);
  }

  async function deleteItem(id: string) {
    await supabase.from("watchlist").delete().eq("id", id);
    setItems(prev => prev.filter(i => i.id !== id));
  }

  async function moveToPurchases(item: WatchlistItem) {
    const { error } = await supabase.from("purchases").insert({
      user_id: user!.id,
      watchlist_id: item.id,
      ebay_item_id: item.ebay_item_id,
      title: item.title,
      purchase_price: item.price,
      shipping_cost: 0,
      tax: 0,
      currency: item.currency,
      image_url: item.image_url,
      seller: item.seller,
      condition: item.condition,
      status: "ordered",
    });
    if (!error) {
      await updateStatus(item.id, "purchased");
    }
  }

  const filtered = filter === "all" ? items : items.filter(i => i.status === filter);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Watchlist</h1>
          <p className="text-gray-500 mt-1">{items.length} item{items.length !== 1 ? "s" : ""} saved</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {(["all", "watching", "purchased", "passed"] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors capitalize
                ${filter === f ? "bg-blue-500/10 border-blue-500 text-blue-400" : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white"}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <Star className="w-12 h-12 text-gray-700 mb-4" />
          <p className="text-white font-medium">No items {filter !== "all" ? `with status "${filter}"` : "in watchlist"}</p>
          <p className="text-gray-500 text-sm mt-1">Save items from Search to track them here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(item => (
            <div key={item.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors">
              <div className="flex gap-4">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.title} className="w-20 h-20 object-cover rounded-lg bg-gray-800 shrink-0" />
                ) : (
                  <div className="w-20 h-20 bg-gray-800 rounded-lg flex items-center justify-center shrink-0">
                    <Package className="w-8 h-8 text-gray-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-white font-medium text-sm line-clamp-2 flex-1">{item.title}</p>
                    <div className="flex gap-2 shrink-0">
                      {item.item_url && (
                        <a href={item.item_url} target="_blank" rel="noopener noreferrer"
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-500 hover:text-white hover:bg-gray-800 transition-colors">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button onClick={() => deleteItem(item.id)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-green-400 font-bold">${item.price.toFixed(2)}</span>
                    {item.condition && <span className="text-gray-500 text-xs">{item.condition}</span>}
                    {item.seller && <span className="text-gray-500 text-xs">by {item.seller}</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    {/* Status selector */}
                    <select
                      value={item.status}
                      onChange={e => updateStatus(item.id, e.target.value as WatchlistItem["status"])}
                      className={`text-xs px-2 py-1 rounded-lg border font-medium bg-transparent focus:outline-none cursor-pointer ${statusStyles[item.status]}`}
                    >
                      {STATUS_OPTIONS.map(s => <option key={s} value={s} className="bg-gray-900 text-white">{s}</option>)}
                    </select>

                    {item.status === "watching" && (
                      <button
                        onClick={() => moveToPurchases(item)}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-blue-500/10 border border-blue-500/20 text-blue-400 hover:bg-blue-500/20 transition-colors"
                      >
                        <ShoppingCart className="w-3 h-3" />
                        Mark as Bought
                      </button>
                    )}

                    <button
                      onClick={() => { setEditingNote(item.id); setNoteText(item.notes); }}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-gray-800 text-gray-400 hover:text-white transition-colors"
                    >
                      <StickyNote className="w-3 h-3" />
                      {item.notes ? "Edit note" : "Add note"}
                    </button>
                  </div>

                  {editingNote === item.id && (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={noteText}
                        onChange={e => setNoteText(e.target.value)}
                        placeholder="Add a note..."
                        autoFocus
                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-blue-500 transition-colors"
                      />
                      <button onClick={() => saveNote(item.id)} className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-500 text-white hover:bg-blue-400 transition-colors">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => setEditingNote(null)} className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-800 text-gray-400 hover:text-white transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {item.notes && editingNote !== item.id && (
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
