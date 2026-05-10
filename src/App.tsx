import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import AuthPage from "./components/AuthPage";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import SearchPage from "./pages/SearchPage";
import WatchlistPage from "./pages/WatchlistPage";
import PurchasesPage from "./pages/PurchasesPage";
import InventoryPage from "./pages/InventoryPage";
import EbayCallback from "./components/EbayCallback";

type Page = "dashboard" | "search" | "watchlist" | "purchases" | "inventory";

function AppInner() {
  const { user, loading } = useAuth();
  const [page, setPage] = useState<Page>("dashboard");
  const [isEbayCallback, setIsEbayCallback] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("code") && params.has("state") === false && window.location.pathname === "/") {
      // eBay redirects to the root with ?code=... after authorization
      const code = params.get("code");
      if (code) setIsEbayCallback(true);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isEbayCallback) {
    return <EbayCallback onDone={() => { setIsEbayCallback(false); window.history.replaceState({}, "", "/"); }} />;
  }

  if (!user) return <AuthPage />;

  return (
    <Layout activePage={page} onNavigate={(p) => setPage(p as Page)}>
      {page === "dashboard" && <Dashboard onNavigate={(p) => setPage(p as Page)} />}
      {page === "search" && <SearchPage />}
      {page === "watchlist" && <WatchlistPage />}
      {page === "purchases" && <PurchasesPage />}
      {page === "inventory" && <InventoryPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
