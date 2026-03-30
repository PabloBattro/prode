"use client";

import { createClient } from "@/lib/supabase/client";

interface Props {
  league: {
    id: string;
    name: string;
    entry_fee: number;
    prize_pool: number;
    prize_split: Record<string, number>;
  };
  memberCount: number;
  token: string;
}

export default function JoinClient({ league, memberCount, token }: Props) {
  const supabase = createClient();

  async function joinWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${location.origin}/auth/callback?next=/join/${token}`,
      },
    });
  }

  const prizePositions = Object.entries(league.prize_split)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([pos, pct]) => ({
      pos,
      amount: league.prize_pool * pct,
    }));

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <p className="text-muted-foreground text-sm uppercase tracking-widest">You&apos;re invited to</p>
          <h1 className="text-3xl font-bold">{league.name}</h1>
        </div>

        {/* Prize pool */}
        <div className="bg-surface border border-border-subtle rounded-xl p-5 text-center space-y-1">
          <p className="text-muted-foreground text-xs uppercase tracking-widest">Prize pool</p>
          <p className="text-5xl font-bold text-amber">${league.prize_pool.toLocaleString()}</p>
          <div className="flex justify-center gap-4 pt-2">
            {prizePositions.map(({ pos, amount }) => (
              <div key={pos} className="text-center">
                <p className="text-xs text-muted-foreground">#{pos}</p>
                <p className="text-sm font-semibold text-amber">${amount.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        {/* League info */}
        <div className="flex justify-between text-sm px-1">
          <span className="text-muted-foreground">{memberCount} players joined</span>
          <span className="text-muted-foreground">Entry: <span className="text-white font-medium">${league.entry_fee}</span></span>
        </div>

        <button
          onClick={joinWithGoogle}
          className="w-full bg-lime text-background font-semibold rounded-xl px-4 py-4 text-lg hover:opacity-90 transition-opacity"
        >
          Join this league
        </button>

        <p className="text-center text-muted-foreground text-xs">
          You&apos;ll pay the entry fee directly to the league admin.
          Predictions unlock after payment is confirmed.
        </p>
      </div>
    </div>
  );
}
