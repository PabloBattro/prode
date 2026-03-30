import { createClient } from "@/lib/supabase/server";
import { explainStandings } from "@/lib/ai/standings-explainer";
import { NextResponse } from "next/server";
import { POINTS_TABLE } from "@/types";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: rankings } = await supabase
    .from("rankings")
    .select("*")
    .order("rank");

  const myRank = rankings?.find((r) => r.user_id === user.id);
  if (!myRank || !rankings) return NextResponse.json({ error: "No data" }, { status: 404 });

  const thirdPlace = rankings[2];
  const leader = rankings[0];

  const { data: remaining } = await supabase
    .from("matches")
    .select("round")
    .not("status", "eq", "finished");

  const maxPointsRemaining = (remaining ?? []).reduce((sum, m) => {
    const pts = POINTS_TABLE[m.round as keyof typeof POINTS_TABLE];
    return sum + (pts?.exact ?? 0);
  }, 0);

  const explanation = await explainStandings({
    userRank: myRank.rank,
    totalUsers: rankings.length,
    userPoints: myRank.total_points,
    leaderPoints: leader?.total_points ?? 0,
    thirdPlacePoints: thirdPlace?.total_points ?? 0,
    remainingMatches: remaining?.length ?? 0,
    maxPointsRemaining,
  });

  return NextResponse.json({ explanation });
}
