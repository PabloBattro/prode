"use client";

import { createClient } from "@/lib/supabase/client";
import { useState, useCallback, useRef } from "react";
import { ConfidenceLevel } from "@/types";

interface Match {
  id: string;
  home_team: string;
  away_team: string;
  home_flag: string;
  away_flag: string;
  kickoff_at: string;
  round: string;
  group_name: string | null;
  isLocked: boolean;
}

interface Prediction {
  match_id: string;
  home_score: number;
  away_score: number;
  ai_confidence: ConfidenceLevel | null;
  ai_reasoning: string | null;
}

interface Props {
  grouped: Record<string, Match[]>;
  predictions: Prediction[];
  userId: string;
}

const ROUND_LABELS: Record<string, string> = {
  group: "Group Stage",
  round_of_32: "Round of 32",
  round_of_16: "Round of 16",
  quarterfinal: "Quarterfinals",
  semifinal: "Semifinals",
  third_place: "Third Place",
  final: "Final",
};

const CONFIDENCE_COLORS: Record<ConfidenceLevel, string> = {
  high: "text-up border-up/30 bg-up/10",
  medium: "text-amber border-amber/30 bg-amber/10",
  low: "text-muted-foreground border-border-subtle bg-surface",
};

export default function PredictionsClient({ grouped, predictions: initial, userId }: Props) {
  const [predictions, setPredictions] = useState<Record<string, { home: number; away: number }>>(
    Object.fromEntries(initial.map((p) => [p.match_id, { home: p.home_score, away: p.away_score }]))
  );
  const [take, setTake] = useState<{ matchId: string; text: string } | null>(null);
  const [loadingTake, setLoadingTake] = useState<string | null>(null);
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const supabase = createClient();

  const handleScore = useCallback(
    (matchId: string, side: "home" | "away", value: string) => {
      const num = parseInt(value) || 0;
      const updated = { ...predictions[matchId], [side]: num };
      setPredictions((prev) => ({ ...prev, [matchId]: updated }));

      if (saveTimers.current[matchId]) {
        clearTimeout(saveTimers.current[matchId]);
      }
      saveTimers.current[matchId] = setTimeout(() => {
        supabase.from("predictions").upsert(
          {
            user_id: userId,
            match_id: matchId,
            home_score: updated.home,
            away_score: updated.away,
          },
          { onConflict: "user_id,match_id" }
        );
      }, 400);
    },
    [predictions, supabase, userId]
  );

  async function fetchTake(match: Match) {
    setLoadingTake(match.id);
    const pred = predictions[match.id] ?? { home: 0, away: 0 };
    const res = await fetch("/api/ai/match-take", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homeTeam: match.home_team,
        awayTeam: match.away_team,
        homePrediction: pred.home,
        awayPrediction: pred.away,
      }),
    });
    const { take: text } = await res.json();
    setTake({ matchId: match.id, text });
    setLoadingTake(null);
  }

  const roundOrder = ["group", "round_of_32", "round_of_16", "quarterfinal", "semifinal", "third_place", "final"];
  const rounds = roundOrder.filter((r) => grouped[r]?.length);

  return (
    <div className="min-h-screen px-4 py-8 max-w-lg mx-auto space-y-8">
      <h1 className="text-2xl font-bold">Predictions</h1>

      {rounds.map((round) => (
        <div key={round} className="space-y-3">
          <h2 className="text-sm text-muted-foreground uppercase tracking-widest font-medium">
            {ROUND_LABELS[round]}
          </h2>

          {grouped[round].map((match) => {
            const pred = predictions[match.id] ?? { home: 0, away: 0 };
            const aiPred = initial.find((p) => p.match_id === match.id);
            const isLocked = match.isLocked;
            const showTake = take?.matchId === match.id;

            return (
              <div
                key={match.id}
                className={`bg-surface border rounded-xl p-4 space-y-3 transition-colors ${
                  isLocked ? "border-border-subtle opacity-75" : "border-border-subtle hover:border-lime/30"
                }`}
              >
                {/* Match row */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 text-right">
                    <span className="font-semibold">{match.home_team}</span>
                    {match.home_flag && <span className="ml-2">{match.home_flag}</span>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isLocked ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xl font-bold tabular-nums">{pred.home}</span>
                        <span className="text-muted-foreground">—</span>
                        <span className="text-xl font-bold tabular-nums">{pred.away}</span>
                        <span className="ml-1 text-xs text-muted-foreground border border-border-subtle px-1.5 py-0.5 rounded-md">Locked</span>
                      </div>
                    ) : (
                      <>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={pred.home}
                          onChange={(e) => handleScore(match.id, "home", e.target.value)}
                          className="w-12 h-10 bg-background border border-border-subtle rounded-lg text-center text-lg font-bold tabular-nums focus:border-lime focus:outline-none transition-colors"
                        />
                        <span className="text-muted-foreground">—</span>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={pred.away}
                          onChange={(e) => handleScore(match.id, "away", e.target.value)}
                          className="w-12 h-10 bg-background border border-border-subtle rounded-lg text-center text-lg font-bold tabular-nums focus:border-lime focus:outline-none transition-colors"
                        />
                      </>
                    )}
                  </div>

                  <div className="flex-1 text-left">
                    {match.away_flag && <span className="mr-2">{match.away_flag}</span>}
                    <span className="font-semibold">{match.away_team}</span>
                  </div>
                </div>

                {/* AI confidence + reasoning */}
                {aiPred?.ai_confidence && (
                  <div className="flex items-start gap-2">
                    <span className={`text-xs border px-1.5 py-0.5 rounded-md font-medium shrink-0 ${CONFIDENCE_COLORS[aiPred.ai_confidence]}`}>
                      {aiPred.ai_confidence}
                    </span>
                    <p className="text-xs text-muted-foreground">{aiPred.ai_reasoning}</p>
                  </div>
                )}

                {/* AI take */}
                {showTake && (
                  <p className="text-xs text-white/80 bg-background border border-lime/20 rounded-lg px-3 py-2">
                    {take?.text}
                  </p>
                )}

                {/* Actions */}
                {!isLocked && (
                  <button
                    onClick={() => fetchTake(match)}
                    disabled={loadingTake === match.id}
                    className="text-xs text-muted-foreground hover:text-lime transition-colors"
                  >
                    {loadingTake === match.id ? "Thinking..." : "Why change this? →"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {rounds.length === 0 && (
        <div className="text-center py-16 space-y-2">
          <p className="text-xl font-bold">No predictions open yet</p>
          <p className="text-muted-foreground text-sm">The admin will open predictions before the tournament starts.</p>
        </div>
      )}
    </div>
  );
}
