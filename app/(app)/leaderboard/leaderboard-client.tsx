"use client";

import { useState } from "react";

interface RankingRow {
  user_id: string;
  display_name: string;
  total_points: number;
  exact_scores: number;
  rank: number;
  prize_amount: number | null;
}

interface Props {
  rankings: RankingRow[];
  currentUserId: string;
  prizePool: number;
  prizeSplit: Record<string, number>;
}

export default function LeaderboardClient({ rankings, currentUserId, prizePool, prizeSplit }: Props) {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loadingExpl, setLoadingExpl] = useState(false);

  const myRow = rankings.find((r) => r.user_id === currentUserId);

  async function fetchExplanation() {
    setLoadingExpl(true);
    const res = await fetch("/api/ai/standings");
    const { explanation } = await res.json();
    setExplanation(explanation);
    setLoadingExpl(false);
  }

  const prizePositions = Object.entries(prizeSplit)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([pos, pct]) => ({ pos, amount: prizePool * pct }));

  return (
    <div className="min-h-screen px-4 py-8 max-w-lg mx-auto space-y-6">
      {/* Prize pool banner */}
      <div className="bg-surface border border-amber/20 rounded-xl p-5 text-center space-y-3">
        <p className="text-xs text-muted-foreground uppercase tracking-widest">Prize pool</p>
        <p className="text-5xl font-bold text-amber">${prizePool.toLocaleString()}</p>
        <div className="flex justify-center gap-6">
          {prizePositions.map(({ pos, amount }) => (
            <div key={pos} className="text-center">
              <p className="text-xs text-muted-foreground">#{pos}</p>
              <p className="text-sm font-semibold text-amber">${amount.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </div>

      {/* My position snapshot */}
      {myRow && (
        <div className="bg-lime/10 border border-lime/30 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Your position</p>
            <p className="text-3xl font-bold text-lime">#{myRow.rank}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">{myRow.total_points} pts</p>
            {myRow.prize_amount && (
              <p className="text-sm text-amber font-medium">${myRow.prize_amount.toLocaleString()} prize</p>
            )}
          </div>
        </div>
      )}

      {/* AI standings explainer */}
      {explanation ? (
        <div className="bg-surface border border-border-subtle rounded-xl p-4 text-sm text-white/80">
          {explanation}
        </div>
      ) : (
        <button
          onClick={fetchExplanation}
          disabled={loadingExpl}
          className="w-full border border-border-subtle text-muted-foreground hover:border-lime hover:text-lime rounded-xl py-3 text-sm transition-colors disabled:opacity-50"
        >
          {loadingExpl ? "Analysing..." : "How do I climb? →"}
        </button>
      )}

      {/* Full leaderboard */}
      <div className="space-y-2">
        <h2 className="text-sm text-muted-foreground uppercase tracking-widest">Standings</h2>
        {rankings.map((row) => {
          const isMe = row.user_id === currentUserId;
          const isPrize = row.prize_amount !== null;

          return (
            <div
              key={row.user_id}
              className={`flex items-center gap-4 px-4 py-3 rounded-xl border transition-colors ${
                isMe
                  ? "bg-lime/10 border-lime/30"
                  : "bg-surface border-border-subtle"
              }`}
            >
              <span className={`w-7 text-center font-bold tabular-nums ${
                row.rank === 1 ? "text-amber" : isMe ? "text-lime" : "text-muted-foreground"
              }`}>
                {row.rank}
              </span>

              <span className={`flex-1 font-medium ${isMe ? "text-lime" : "text-white"}`}>
                {row.display_name} {isMe && "(you)"}
              </span>

              <div className="text-right">
                <p className="font-bold tabular-nums">{row.total_points}</p>
                <p className="text-xs text-muted-foreground">{row.exact_scores} exact</p>
              </div>

              {isPrize && (
                <span className="text-xs font-semibold text-amber tabular-nums w-16 text-right">
                  ${row.prize_amount!.toLocaleString()}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
