import { useEffect, useState } from "react";
import { ShoppingBag, Star, Package, DollarSign, TrendingUp, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

interface Stats {
  watchlistCount: number;
  purchaseCount: number;
  inventoryCount: number;
  totalSpent: number;
  totalInventoryValue: number;
  recentPurchases: Array<{ title: string; total_paid: number; status: string; purchase_date: string; image_url: string }>;
  pendingDeliveries: number;
}

const statusColors: Record<string, string> = {
  ordered: "text-yellow-400 bg-yellow-400/10",
  shipped: "text-blue-400 bg-blue-400/10",
  delivered: "text-green-400 bg-green-400/10",
  returned: "text-gray-400 bg-gray-400/10",
  issue: "text-red-400 bg-red-400/10",
};

export default function Dashboard({ onNavigate }: { onNavigate: (p: string) => void }) {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    async function load() {
      const [watchRes, purchRes, invRes] = await Promise.all([
        supabase.from("watchlist").select("id", { count: "exact", head: true }).eq("user_id", user!.id),
        supabase.from("purchases").select("id, title, total_paid, status, purchase_date, image_url").eq("user_id", user!.id),
        supabase.from("inventory").select("id, cost_basis, estimated_value, status").eq("user_id", user!.id),
      ]);

      const purchases = purchRes.data ?? [];
      const inventory = invRes.data ?? [];

      const totalSpent = purchases.reduce((s, p) => s + (p.total_paid ?? 0), 0);
      const totalInventoryValue = inventory
        .filter(i => i.status === "in_stock" || i.status === "listed")
        .reduce((s, i) => s + (i.estimated_value || i.cost_basis || 0), 0);

      setStats({
        watchlistCount: watchRes.count ?? 0,
        purchaseCount: purchases.length,
        inventoryCount: inventory.filter(i => i.status === "in_stock").length,
        totalSpent,
        totalInventoryValue,
        recentPurchases: purchases.sort((a, b) => b.purchase_date.localeCompare(a.purchase_date)).slice(0, 5),
        pendingDeliveries: purchases.filter(p => p.status === "ordered" || p.status === "shipped").length,
      });
      setLoading(false);
    }
    load();
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const s = stats!;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-500 mt-1">Your eBay buying overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: "Total Spent", value: `$${s.totalSpent.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: DollarSign, color: "text-green-400", bg: "bg-green-400/10" },
          { label: "Purchases", value: s.purchaseCount, icon: ShoppingBag, color: "text-blue-400", bg: "bg-blue-400/10" },
          { label: "Watchlist", value: s.watchlistCount, icon: Star, color: "text-yellow-400", bg: "bg-yellow-400/10" },
          { label: "In Stock", value: s.inventoryCount, icon: Package, color: "text-orange-400", bg: "bg-orange-400/10" },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-gray-500 text-sm font-medium">{label}</span>
              <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center`}>
                <Icon className={`w-4.5 h-4.5 ${color}`} />
              </div>
            </div>
            <div className="text-2xl font-bold text-white">{value}</div>
          </div>
        ))}
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 bg-teal-400/10 rounded-lg flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-teal-400" />
          </div>
          <div>
            <div className="text-gray-500 text-sm">Inventory Value</div>
            <div className="text-xl font-bold text-white">${s.totalInventoryValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 flex items-center gap-4">
          <div className="w-10 h-10 bg-blue-400/10 rounded-lg flex items-center justify-center">
            <Clock className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <div className="text-gray-500 text-sm">Pending Deliveries</div>
            <div className="text-xl font-bold text-white">{s.pendingDeliveries}</div>
          </div>
        </div>
      </div>

      {/* Recent purchases */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h2 className="text-white font-semibold">Recent Purchases</h2>
          <button onClick={() => onNavigate("purchases")} className="text-blue-400 hover:text-blue-300 text-sm transition-colors">
            View all
          </button>
        </div>
        {s.recentPurchases.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ShoppingBag className="w-10 h-10 text-gray-700 mx-auto mb-3" />
            <p className="text-gray-500">No purchases yet</p>
            <button onClick={() => onNavigate("search")} className="mt-3 text-blue-400 hover:text-blue-300 text-sm transition-colors">
              Start searching eBay
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {s.recentPurchases.map((p, i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.title} className="w-12 h-12 object-cover rounded-lg bg-gray-800 shrink-0" />
                ) : (
                  <div className="w-12 h-12 bg-gray-800 rounded-lg flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5 text-gray-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-white text-sm font-medium truncate">{p.title}</div>
                  <div className="text-gray-500 text-xs mt-0.5">{p.purchase_date}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-white font-semibold text-sm">${p.total_paid?.toFixed(2)}</div>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs font-medium ${statusColors[p.status] ?? "text-gray-400 bg-gray-400/10"}`}>
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-white font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Search eBay", page: "search", icon: ShoppingBag, desc: "Find items to buy" },
            { label: "Watchlist", page: "watchlist", icon: Star, desc: "Items you're tracking" },
            { label: "Log Purchase", page: "purchases", icon: CheckCircle, desc: "Record a new buy" },
            { label: "Inventory", page: "inventory", icon: Package, desc: "Manage your stock" },
          ].map(({ label, page, icon: Icon, desc }) => (
            <button
              key={page}
              onClick={() => onNavigate(page)}
              className="bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-gray-700 rounded-xl p-4 text-left transition-all group"
            >
              <Icon className="w-5 h-5 text-blue-400 mb-3" />
              <div className="text-white text-sm font-medium">{label}</div>
              <div className="text-gray-500 text-xs mt-0.5">{desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
