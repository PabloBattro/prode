import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminClient from "./admin-client";

export default async function AdminPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: league } = await supabase
    .from("leagues")
    .select("*")
    .eq("admin_id", user.id)
    .single();

  if (!league) {
    redirect("/admin/setup");
  }

  const { data: members } = await supabase
    .from("league_members")
    .select("*, profile:profiles(display_name, email)")
    .eq("league_id", league.id)
    .order("joined_at");

  const { data: matches } = await supabase
    .from("matches")
    .select("id, home_team, away_team, kickoff_at, round, status, predictions_open")
    .order("kickoff_at")
    .limit(20);

  const paidCount = members?.filter((m) => m.paid).length ?? 0;

  const memberIds = members?.map((m) => m.user_id) ?? [];
  const { count: predictionsCount } = memberIds.length
    ? await supabase
        .from("predictions")
        .select("id", { count: "exact", head: true })
        .in("user_id", memberIds)
    : { count: 0 };

  return (
    <AdminClient
      league={league}
      members={members ?? []}
      matches={matches ?? []}
      paidCount={paidCount}
      predictionsCount={predictionsCount ?? 0}
    />
  );
}
