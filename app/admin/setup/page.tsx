"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminSetupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [entryFee, setEntryFee] = useState("100");
  const [split1, setSplit1] = useState("60");
  const [split2, setSplit2] = useState("30");
  const [split3, setSplit3] = useState("10");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const splitTotal = Number(split1) + Number(split2) + Number(split3);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (splitTotal !== 100) {
      setError("Prize split must total 100%");
      return;
    }

    setLoading(true);
    const res = await fetch("/api/admin/create-league", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        entry_fee: Number(entryFee),
        split1: Number(split1),
        split2: Number(split2),
        split3: Number(split3),
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Something went wrong");
      return;
    }

    router.push("/admin");
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Create your league</h1>
          <p className="text-sm text-muted-foreground mt-1">Set it up once — share the invite link after.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground uppercase tracking-widest">League name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Los Amigos 2026"
              className="w-full bg-surface border border-border-subtle rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-lime"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground uppercase tracking-widest">Entry fee (USD)</label>
            <input
              required
              type="number"
              min="0"
              step="1"
              value={entryFee}
              onChange={(e) => setEntryFee(e.target.value)}
              className="w-full bg-surface border border-border-subtle rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-lime"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs text-muted-foreground uppercase tracking-widest">
              Prize split (%)
              {splitTotal !== 100 && (
                <span className="ml-2 text-red-400">= {splitTotal}%</span>
              )}
              {splitTotal === 100 && (
                <span className="ml-2 text-lime">= 100% ✓</span>
              )}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "1st", value: split1, set: setSplit1 },
                { label: "2nd", value: split2, set: setSplit2 },
                { label: "3rd", value: split3, set: setSplit3 },
              ].map(({ label, value, set }) => (
                <div key={label} className="space-y-1">
                  <p className="text-xs text-muted-foreground text-center">{label}</p>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={value}
                    onChange={(e) => set(e.target.value)}
                    className="w-full bg-surface border border-border-subtle rounded-lg px-2 py-2 text-sm text-center focus:outline-none focus:border-lime"
                  />
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={loading || splitTotal !== 100}
            className="w-full bg-lime text-background font-semibold py-3 rounded-xl disabled:opacity-40 transition-opacity hover:opacity-90"
          >
            {loading ? "Creating…" : "Create league"}
          </button>
        </form>
      </div>
    </div>
  );
}
