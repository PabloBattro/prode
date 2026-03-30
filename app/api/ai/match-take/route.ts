import { createClient } from "@/lib/supabase/server";
import { getMatchTake } from "@/lib/ai/match-take";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { homeTeam, awayTeam, homePrediction, awayPrediction } = await request.json();

  const take = await getMatchTake(homeTeam, awayTeam, {
    home: homePrediction,
    away: awayPrediction,
  });

  return NextResponse.json({ take });
}
