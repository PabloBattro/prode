import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import JoinClient from "./join-client";

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();

  const { data: league } = await supabase
    .from("leagues")
    .select(`
      id, name, entry_fee, prize_pool, prize_split,
      league_members(count)
    `)
    .eq("invite_token", token)
    .single();

  if (!league) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-xl font-semibold">Invalid invite link</p>
          <p className="text-muted-foreground">This link may have expired or is incorrect.</p>
        </div>
      </div>
    );
  }

  const { data: { user } } = await supabase.auth.getUser();

  // If already logged in, join the league and redirect
  if (user) {
    const { error } = await supabase
      .from("league_members")
      .upsert({ league_id: league.id, user_id: user.id }, { onConflict: "league_id,user_id" });

    if (!error) redirect("/home");
  }

  const memberCount = (league.league_members as { count: number }[])[0]?.count ?? 0;

  return <JoinClient league={league} memberCount={memberCount} token={token} />;
}
