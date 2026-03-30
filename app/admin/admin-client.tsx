"use client";

import { createClient } from "@/lib/supabase/client";
import { useState } from "react";

interface Member {
  id: string;
  user_id: string;
  paid: boolean;
  joined_at: string;
  profile: { display_name: string; email: string } | null;
}

interface Match {
  id: string;
  home_team: string;
  away_team: string;
  kickoff_at: string;
  round: string;
  status: string;
  predictions_open: boolean;
}

interface League {
  id: string;
  name: string;
  entry_fee: number;
  prize_pool: number;
  invite_token: string;
}

interface Props {
  league: League;
  members: Member[];
  matches: Match[];
  paidCount: number;
  predictionsCount: number;
}

export default function AdminClient({ league, members: initial, matches, paidCount, predictionsCount }: Props) {
  const [members, setMembers] = useState(initial);
  const [tab, setTab] = useState<"members" | "matches">("members");
  const [resultForm, setResultForm] = useState<{ matchId: string; home: string; away: string } | null>(null);
  const supabase = createClient();

  const inviteUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/join/${league.invite_token}`;

  async function togglePaid(memberId: string, userId: string, currentPaid: boolean) {
    const newPaid = !currentPaid;
    await supabase
      .from("league_members")
      .update({ paid: newPaid })
      .eq("id", memberId);

    if (newPaid) {
      // Update prize pool
      await supabase
        .from("leagues")
        .update({ prize_pool: (paidCount + 1) * league.entry_fee })
        .eq("id", league.id);
    }

    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, paid: newPaid } : m))
    );
  }

  async function submitResult(matchId: string) {
    if (!resultForm) return;
    const home = parseInt(resultForm.home);
    const away = parseInt(resultForm.away);
    const winner = home > away ? "home" : away > home ? "away" : "draw";

    await supabase.from("match_results").upsert({
      match_id: matchId,
      home_score: home,
      away_score: away,
      winner,
      confirmed_at: new Date().toISOString(),
    }, { onConflict: "match_id" });

    await supabase
      .from("matches")
      .update({ status: "finished" })
      .eq("id", matchId);

    setResultForm(null);
  }

  async function togglePredictionsOpen(matchId: string, current: boolean) {
    await supabase
      .from("matches")
      .update({ predictions_open: !current })
      .eq("id", matchId);
  }

  function copyInvite() {
    navigator.clipboard.writeText(inviteUrl);
  }

  return (
    <div className="min-h-screen px-4 py-8 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{league.name}</h1>
        <span className="text-xs text-muted-foreground bg-surface border border-border-subtle px-2 py-1 rounded-lg">Admin</span>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Prize pool", value: `$${league.prize_pool}` },
          { label: "Paid", value: `${paidCount}/${members.length}` },
          { label: "Predictions", value: predictionsCount },
        ].map(({ label, value }) => (
          <div key={label} className="bg-surface border border-border-subtle rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-lime">{value}</p>
            <p className="text-xs text-muted-foreground mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Invite link */}
      <div className="bg-surface border border-border-subtle rounded-xl p-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground truncate">{inviteUrl}</p>
        <button
          onClick={copyInvite}
          className="text-lime text-sm font-medium whitespace-nowrap hover:opacity-80"
        >
          Copy link
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {(["members", "matches"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
              tab === t
                ? "bg-lime text-background"
                : "bg-surface border border-border-subtle text-muted-foreground hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "members" && (
        <div className="space-y-2">
          {members.map((m) => (
            <div
              key={m.id}
              className="bg-surface border border-border-subtle rounded-xl px-4 py-3 flex items-center justify-between"
            >
              <div>
                <p className="font-medium">{m.profile?.display_name ?? "Unknown"}</p>
                <p className="text-xs text-muted-foreground">{m.profile?.email}</p>
              </div>
              <button
                onClick={() => togglePaid(m.id, m.user_id, m.paid)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  m.paid
                    ? "bg-up/20 text-up border border-up/30"
                    : "bg-surface border border-border-subtle text-muted-foreground hover:border-lime hover:text-lime"
                }`}
              >
                {m.paid ? "Paid ✓" : "Mark paid"}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "matches" && (
        <div className="space-y-2">
          {matches.map((m) => (
            <div key={m.id} className="bg-surface border border-border-subtle rounded-xl px-4 py-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">{m.home_team} vs {m.away_team}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full border ${
                  m.status === "finished"
                    ? "text-muted-foreground border-border-subtle"
                    : "text-lime border-lime/30"
                }`}>
                  {m.status}
                </span>
              </div>

              <div className="flex gap-2">
                {m.status !== "finished" && (
                  <>
                    {resultForm?.matchId === m.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="number"
                          min="0"
                          max="20"
                          placeholder="0"
                          value={resultForm.home}
                          onChange={(e) => setResultForm({ ...resultForm, home: e.target.value })}
                          className="w-14 bg-background border border-border-subtle rounded-lg px-2 py-1 text-center text-sm"
                        />
                        <span className="text-muted-foreground">-</span>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          placeholder="0"
                          value={resultForm.away}
                          onChange={(e) => setResultForm({ ...resultForm, away: e.target.value })}
                          className="w-14 bg-background border border-border-subtle rounded-lg px-2 py-1 text-center text-sm"
                        />
                        <button
                          onClick={() => submitResult(m.id)}
                          className="bg-lime text-background text-xs font-semibold px-3 py-1.5 rounded-lg"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setResultForm(null)}
                          className="text-muted-foreground text-xs px-2"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setResultForm({ matchId: m.id, home: "", away: "" })}
                        className="text-xs border border-border-subtle text-muted-foreground hover:text-white hover:border-lime px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Enter result
                      </button>
                    )}
                  </>
                )}
                <button
                  onClick={() => togglePredictionsOpen(m.id, m.predictions_open)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                    m.predictions_open
                      ? "border-lime/30 text-lime"
                      : "border-border-subtle text-muted-foreground hover:border-lime hover:text-lime"
                  }`}
                >
                  {m.predictions_open ? "Predictions open" : "Open predictions"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
