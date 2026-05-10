import { ReactNode, useEffect, useState } from "react";
import {
  ShoppingBag, LayoutDashboard, Search, Star, Package,
  LogOut, Menu, X, ChevronRight, Link2, Link2Off, Loader2
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

const authStartUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ebay-auth-start`;

type Page = "dashboard" | "search" | "watchlist" | "purchases" | "inventory";

interface LayoutProps {
  children: ReactNode;
  activePage: Page;
  onNavigate: (page: Page) => void;
}

const navItems: Array<{ id: Page; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "search", label: "Search eBay", icon: Search },
  { id: "watchlist", label: "Watchlist", icon: Star },
  { id: "purchases", label: "Purchases", icon: ShoppingBag },
  { id: "inventory", label: "Inventory", icon: Package },
];

export default function Layout({ children, activePage, onNavigate }: LayoutProps) {
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ebayUsername, setEbayUsername] = useState<string | null>(null);
  const [ebayConnecting, setEbayConnecting] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("ebay_tokens")
      .select("ebay_username")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setEbayUsername(data?.ebay_username ?? null));
  }, [user]);

  async function connectEbay() {
    setEbayConnecting(true);
    try {
      const session = (await supabase.auth.getSession()).data.session;
      const res = await fetch(authStartUrl, {
        headers: { "Authorization": `Bearer ${session?.access_token}` },
      });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } finally {
      setEbayConnecting(false);
    }
  }

  async function disconnectEbay() {
    if (!user) return;
    await supabase.from("ebay_tokens").delete().eq("user_id", user.id);
    setEbayUsername(null);
  }

  return (
    <div className="min-h-screen bg-gray-950 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-gray-900 border-r border-gray-800 flex flex-col transition-transform duration-200
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        {/* Logo */}
        <div className="px-6 py-5 border-b border-gray-800 flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
            <ShoppingBag className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-white font-semibold text-sm">One of a Kind</div>
            <div className="text-gray-500 text-xs">by Caliskan</div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                onClick={() => { onNavigate(id); setMobileOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group
                  ${active
                    ? "bg-blue-500/10 text-blue-400"
                    : "text-gray-400 hover:text-white hover:bg-gray-800"
                  }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">{label}</span>
                {active && <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
              </button>
            );
          })}
        </nav>

        {/* eBay Connection */}
        <div className="px-3 pb-3 border-t border-gray-800 pt-3">
          {ebayUsername ? (
            <div className="px-3 py-2.5 rounded-lg bg-green-500/5 border border-green-500/20">
              <div className="flex items-center gap-2 mb-1.5">
                <Link2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                <span className="text-green-400 text-xs font-medium">eBay Connected</span>
              </div>
              <p className="text-gray-300 text-xs font-medium truncate mb-2">{ebayUsername}</p>
              <button
                onClick={disconnectEbay}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-400 transition-colors"
              >
                <Link2Off className="w-3 h-3" />
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={connectEbay}
              disabled={ebayConnecting}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-dashed border-gray-700 text-gray-400 hover:text-white hover:border-blue-500/50 hover:bg-blue-500/5 text-sm font-medium transition-all disabled:opacity-50"
            >
              {ebayConnecting
                ? <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                : <Link2 className="w-4 h-4 shrink-0" />
              }
              {ebayConnecting ? "Redirecting..." : "Connect eBay Account"}
            </button>
          )}
        </div>

        {/* User */}
        <div className="px-3 py-4 border-t border-gray-800">
          <div className="flex items-center gap-3 px-3 py-2 mb-2">
            <div className="w-8 h-8 bg-gray-700 rounded-full flex items-center justify-center text-gray-300 text-sm font-medium">
              {user?.email?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white text-sm font-medium truncate">{user?.email}</div>
            </div>
          </div>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-20 bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
          <button onClick={() => setMobileOpen(true)} className="text-gray-400 hover:text-white">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center">
              <ShoppingBag className="w-3 h-3 text-white" />
            </div>
            <span className="text-white font-semibold text-sm">One of a Kind</span>
          </div>
          <button onClick={() => setMobileOpen(false)} className="ml-auto text-gray-400 hover:text-white">
            {mobileOpen && <X className="w-5 h-5" />}
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
