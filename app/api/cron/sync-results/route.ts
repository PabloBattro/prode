import { createServiceClient } from "@/lib/supabase/service";
import { calculatePoints } from "@/lib/scoring/calculate";
import { NextResponse } from "next/server";
import { Round } from "@/types";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();

  // Find matches that should be finished (kickoff > 2 hours ago, not yet confirmed)
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

  const { data: liveMatches } = await supabase
    .from("matches")
    .select("id, round")
    .in("status", ["scheduled", "live"])
    .lt("kickoff_at", twoHoursAgo);

  if (!liveMatches?.length) {
    return NextResponse.json({ message: "No matches to process" });
  }

  // Fetch results from API-Football
  const processed: string[] = [];

  for (const match of liveMatches) {
    if (!match) continue;

    try {
      const result = await fetchMatchResult(match.id);
      if (!result) continue;

      // Save result
      await supabase.from("match_results").upsert({
        match_id: match.id,
        home_score: result.home_score,
        away_score: result.away_score,
        winner: result.winner,
        confirmed_at: new Date().toISOString(),
      }, { onConflict: "match_id" });

      await supabase.from("matches").update({ status: "finished" }).eq("id", match.id);

      // Score all predictions for this match
      const { data: predictions } = await supabase
        .from("predictions")
        .select("id, user_id, home_score, away_score")
        .eq("match_id", match.id);

      if (predictions?.length) {
        const pointsRows = predictions.map((p) => {
          const scored = calculatePoints(
            { home_score: p.home_score, away_score: p.away_score },
            result,
            match.round as Round
          );
          return {
            user_id: p.user_id,
            match_id: match.id,
            points: scored.points,
            breakdown: scored.breakdown,
          };
        });

        await supabase.from("user_points").upsert(pointsRows, { onConflict: "user_id,match_id" });
      }

      processed.push(match.id);
    } catch (err) {
      console.error(`Failed to process match ${match.id}:`, err);
    }
  }

  return NextResponse.json({ processed });
}

async function fetchMatchResult(matchId: string): Promise<{
  home_score: number;
  away_score: number;
  winner: "home" | "away" | "draw";
} | null> {
  // Look up api_football_id from DB
  const supabase = createServiceClient();
  const { data: match } = await supabase
    .from("matches")
    .select("api_football_id")
    .eq("id", matchId)
    .single();

  if (!match?.api_football_id) return null;

  const res = await fetch(
    `https://v3.football.api-sports.io/fixtures?id=${match.api_football_id}`,
    { headers: { "x-apisports-key": process.env.API_FOOTBALL_KEY! } }
  );

  const data = await res.json();
  const fixture = data?.response?.[0];
  if (!fixture) return null;

  const status = fixture.fixture?.status?.short;
  if (!["FT", "AET", "PEN"].includes(status)) return null;

  const home = fixture.score?.fulltime?.home ?? fixture.goals?.home;
  const away = fixture.score?.fulltime?.away ?? fixture.goals?.away;

  if (home === null || away === null) return null;

  let winner: "home" | "away" | "draw" = "draw";
  if (status === "PEN") {
    const penHome = fixture.score?.penalty?.home;
    const penAway = fixture.score?.penalty?.away;
    winner = penHome > penAway ? "home" : "away";
  } else {
    winner = home > away ? "home" : away > home ? "away" : "draw";
  }

  return { home_score: home, away_score: away, winner };
}
