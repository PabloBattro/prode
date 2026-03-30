import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import PredictionsClient from "./predictions-client";

export default async function PredictionsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  // Check paid status
  const { data: member } = await supabase
    .from("league_members")
    .select("paid, league_id")
    .eq("user_id", user.id)
    .single();

  if (!member?.paid) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center space-y-3 max-w-sm">
          <div className="text-4xl">⏳</div>
          <h2 className="text-xl font-bold">Awaiting payment</h2>
          <p className="text-muted-foreground text-sm">
            Once the admin confirms your payment, your predictions will unlock.
          </p>
        </div>
      </div>
    );
  }

  // Get open matches with user predictions
  const { data: matches } = await supabase
    .from("matches")
    .select("*, match_results(*)")
    .eq("predictions_open", true)
    .order("kickoff_at");

  const { data: userPredictions } = await supabase
    .from("predictions")
    .select("*")
    .eq("user_id", user.id)
    .in("match_id", matches?.map((m) => m.id) ?? []);

  const { data: aiPredictions } = await supabase
    .from("ai_predictions")
    .select("*")
    .in("match_id", matches?.map((m) => m.id) ?? []);

  // Seed user predictions from AI if missing
  const userPredMap = new Map(userPredictions?.map((p) => [p.match_id, p]) ?? []);
  const aiPredMap = new Map(aiPredictions?.map((p) => [p.match_id, p]) ?? []);

  // Insert AI predictions for any matches without user predictions
  const missing = matches?.filter((m) => !userPredMap.has(m.id) && aiPredMap.has(m.id)) ?? [];
  if (missing.length > 0) {
    await supabase.from("predictions").upsert(
      missing.map((m) => {
        const ai = aiPredMap.get(m.id)!;
        return {
          user_id: user.id,
          match_id: m.id,
          home_score: ai.home_score,
          away_score: ai.away_score,
          ai_confidence: ai.confidence,
          ai_reasoning: ai.reasoning,
        };
      }),
      { onConflict: "user_id,match_id" }
    );
  }

  // Reload predictions after seeding
  const { data: finalPredictions } = await supabase
    .from("predictions")
    .select("*")
    .eq("user_id", user.id)
    .in("match_id", matches?.map((m) => m.id) ?? []);

  const now = new Date();
  const matchesWithLock = (matches ?? []).map((m) => ({
    ...m,
    isLocked: new Date(m.kickoff_at).getTime() - now.getTime() < 60 * 60 * 1000,
  }));

  // Group by round
  const grouped = matchesWithLock.reduce<Record<string, typeof matchesWithLock>>((acc, m) => {
    const key = m.round;
    if (!acc[key]) acc[key] = [];
    acc[key].push(m);
    return acc;
  }, {});

  return (
    <PredictionsClient
      grouped={grouped}
      predictions={finalPredictions ?? []}
      userId={user.id}
    />
  );
}
