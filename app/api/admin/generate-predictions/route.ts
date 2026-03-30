import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { generatePredictions } from "@/lib/ai/generate-predictions";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Verify admin
  const { data: league } = await supabase
    .from("leagues")
    .select("id")
    .eq("admin_id", user.id)
    .single();

  if (!league) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { round } = await request.json();

  const { data: matches } = await supabase
    .from("matches")
    .select("id, home_team, away_team, round, group_name")
    .eq("predictions_open", true)
    .eq(round ? "round" : "predictions_open", round ?? true);

  if (!matches?.length) {
    return NextResponse.json({ error: "No open matches found" }, { status: 400 });
  }

  const predictions = await generatePredictions(matches);

  // Upsert AI predictions (service role — no RLS write policy)
  const service = createServiceClient();
  const { error } = await service
    .from("ai_predictions")
    .upsert(
      predictions.map((p) => ({
        match_id: p.match_id,
        home_score: p.home_score,
        away_score: p.away_score,
        confidence: p.confidence,
        reasoning: p.reasoning,
        generated_at: new Date().toISOString(),
      })),
      { onConflict: "match_id" }
    );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ count: predictions.length });
}
