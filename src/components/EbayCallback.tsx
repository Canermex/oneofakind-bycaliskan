import { useEffect, useState } from "react";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

const callbackUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ebay-auth-callback`;

interface Props {
  onDone: () => void;
}

export default function EbayCallback({ onDone }: Props) {
  const { user } = useAuth();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) {
      setStatus("error");
      setMessage("No authorization code found.");
      return;
    }

    (async () => {
      // Wait for auth session to be available
      let session = (await supabase.auth.getSession()).data.session;
      if (!session && user) {
        await new Promise(r => setTimeout(r, 500));
        session = (await supabase.auth.getSession()).data.session;
      }

      if (!session) {
        setStatus("error");
        setMessage("You must be logged in to connect your eBay account.");
        return;
      }

      try {
        const res = await fetch(callbackUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ code }),
        });

        const data = await res.json();
        if (!res.ok || data.error) {
          setStatus("error");
          setMessage(data.error ?? "Failed to connect eBay account.");
        } else {
          setStatus("success");
          setMessage(data.ebay_username ? `Connected as ${data.ebay_username}` : "eBay account connected!");
        }
      } catch (err) {
        setStatus("error");
        setMessage(String(err));
      }
    })();
  }, [user]);

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 max-w-sm w-full text-center space-y-4">
        {status === "loading" && (
          <>
            <Loader2 className="w-10 h-10 text-blue-400 animate-spin mx-auto" />
            <p className="text-white font-semibold text-lg">Connecting eBay Account</p>
            <p className="text-gray-500 text-sm">Exchanging authorization code...</p>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle className="w-10 h-10 text-green-400 mx-auto" />
            <p className="text-white font-semibold text-lg">eBay Connected!</p>
            <p className="text-gray-400 text-sm">{message}</p>
            <button
              onClick={onDone}
              className="w-full mt-2 px-4 py-2.5 bg-blue-500 hover:bg-blue-400 text-white font-semibold rounded-xl text-sm transition-colors"
            >
              Go to Dashboard
            </button>
          </>
        )}
        {status === "error" && (
          <>
            <XCircle className="w-10 h-10 text-red-400 mx-auto" />
            <p className="text-white font-semibold text-lg">Connection Failed</p>
            <p className="text-gray-400 text-sm">{message}</p>
            <button
              onClick={onDone}
              className="w-full mt-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-white font-semibold rounded-xl text-sm transition-colors"
            >
              Back to App
            </button>
          </>
        )}
      </div>
    </div>
  );
}
