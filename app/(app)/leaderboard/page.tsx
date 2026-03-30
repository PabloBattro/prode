import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import LeaderboardClient from "./leaderboard-client";

export default async function LeaderboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: rankings } = await supabase
    .from("rankings")
    .select("*")
    .order("rank");

  const { data: league } = await supabase
    .from("leagues")
    .select("prize_pool, prize_split")
    .single();

  // Enrich rankings with prize amounts
  const enriched = (rankings ?? []).map((r) => ({
    ...r,
    prize_amount: league?.prize_split?.[String(r.rank)]
      ? league.prize_pool * league.prize_split[String(r.rank)]
      : null,
  }));

  return (
    <LeaderboardClient
      rankings={enriched}
      currentUserId={user.id}
      prizePool={league?.prize_pool ?? 0}
      prizeSplit={league?.prize_split ?? {}}
    />
  );
}
