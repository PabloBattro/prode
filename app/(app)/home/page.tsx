import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: member } = await supabase
    .from("league_members")
    .select("paid, league:leagues(name, prize_pool, prize_split)")
    .eq("user_id", user.id)
    .single();

  const { data: myRanking } = await supabase
    .from("rankings")
    .select("rank, total_points, exact_scores")
    .eq("user_id", user.id)
    .single();

  const { data: totalUsers } = await supabase
    .from("rankings")
    .select("user_id", { count: "exact" });

  // Today's matches
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();

  const { data: todayMatches } = await supabase
    .from("matches")
    .select("*, match_results(*)")
    .gte("kickoff_at", startOfDay)
    .lt("kickoff_at", endOfDay)
    .order("kickoff_at");

  const { data: myPredictions } = await supabase
    .from("predictions")
    .select("match_id, home_score, away_score")
    .eq("user_id", user.id)
    .in("match_id", todayMatches?.map((m) => m.id) ?? []);

  const predMap = new Map(myPredictions?.map((p) => [p.match_id, p]) ?? []);

  // Points earned today
  const { data: todayPoints } = await supabase
    .from("user_points")
    .select("points")
    .eq("user_id", user.id)
    .in("match_id", todayMatches?.map((m) => m.id) ?? []);

  const pointsToday = todayPoints?.reduce((sum, p) => sum + p.points, 0) ?? 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const league = member?.league as unknown as { name: string; prize_pool: number; prize_split: Record<string, number> } | null;
  const myPrize = myRanking && league?.prize_split
    ? (league.prize_split[String(myRanking.rank)]
        ? league.prize_pool * league.prize_split[String(myRanking.rank)]
        : null)
    : null;

  const hasUnlockedPredictions = todayMatches?.some((m) => {
    const kickoff = new Date(m.kickoff_at);
    return kickoff.getTime() - Date.now() > 60 * 60 * 1000;
  });

  return (
    <div className="min-h-screen px-4 py-8 max-w-lg mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{league?.name ?? "Prode 2026"}</h1>
        <Link href="/leaderboard" className="text-sm text-muted-foreground hover:text-lime transition-colors">
          Full table →
        </Link>
      </div>

      {/* Prize pool banner */}
      <div className="bg-surface border border-amber/20 rounded-xl px-5 py-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-widest">Prize pool</p>
          <p className="text-3xl font-bold text-amber">${league?.prize_pool?.toLocaleString() ?? "—"}</p>
        </div>
        {myPrize && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Your prize</p>
            <p className="text-2xl font-bold text-amber">${myPrize.toLocaleString()}</p>
          </div>
        )}
      </div>

      {/* Rank snapshot */}
      {myRanking && (
        <div className="bg-surface border border-border-subtle rounded-xl px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Your rank</p>
            <p className="text-5xl font-bold text-lime">#{myRanking.rank}</p>
            <p className="text-xs text-muted-foreground mt-1">of {totalUsers?.length ?? "—"} players</p>
          </div>
          <div className="text-right space-y-1">
            <div>
              <p className="text-3xl font-bold tabular-nums">{myRanking.total_points}</p>
              <p className="text-xs text-muted-foreground">points</p>
            </div>
            {pointsToday > 0 && (
              <p className="text-sm text-up font-semibold">+{pointsToday} today</p>
            )}
          </div>
        </div>
      )}

      {/* Today's matches */}
      <div className="space-y-3">
        <h2 className="text-sm text-muted-foreground uppercase tracking-widest">
          {todayMatches?.length ? "Today's matches" : "No matches today"}
        </h2>

        {todayMatches?.map((match) => {
          const pred = predMap.get(match.id);
          const result = match.match_results?.[0];

          return (
            <div key={match.id} className="bg-surface border border-border-subtle rounded-xl px-4 py-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{match.home_team}</span>
                <div className="text-center mx-3">
                  {result ? (
                    <span className="font-bold tabular-nums text-lg">
                      {result.home_score}–{result.away_score}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">
                      {new Date(match.kickoff_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
                <span className="font-medium text-right">{match.away_team}</span>
              </div>
              {pred && (
                <p className="text-xs text-muted-foreground text-center mt-1.5">
                  Your pick: {match.home_team} {pred.home_score}–{pred.away_score} {match.away_team}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* CTA */}
      {member?.paid && (
        <Link
          href="/predictions"
          className={`block w-full text-center rounded-xl py-4 font-semibold text-lg transition-opacity ${
            hasUnlockedPredictions
              ? "bg-lime text-background hover:opacity-90"
              : "bg-surface border border-border-subtle text-muted-foreground"
          }`}
        >
          {hasUnlockedPredictions ? "Update predictions →" : "View predictions →"}
        </Link>
      )}

      {!member?.paid && (
        <div className="bg-surface border border-border-subtle rounded-xl px-4 py-4 text-center space-y-1">
          <p className="font-medium">Payment pending</p>
          <p className="text-sm text-muted-foreground">Your predictions will unlock once the admin confirms your payment.</p>
        </div>
      )}
    </div>
  );
}
