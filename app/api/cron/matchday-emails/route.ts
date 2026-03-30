import { createServiceClient } from "@/lib/supabase/service";
import { sendEmail, matchdaySummaryHtml } from "@/lib/email/send";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!;

  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();

  const { data: todayMatches } = await supabase
    .from("matches")
    .select("id")
    .gte("kickoff_at", startOfDay)
    .lt("kickoff_at", endOfDay)
    .eq("status", "finished");

  if (!todayMatches?.length) {
    return NextResponse.json({ message: "No finished matches today" });
  }

  const matchIds = todayMatches.map((m) => m.id);
  const dateRef = today.toISOString().split("T")[0];

  const { data: members } = await supabase
    .from("league_members")
    .select("user_id, profile:profiles(display_name, email)")
    .eq("paid", true);

  const { data: rankings } = await supabase.from("rankings").select("*");
  const { data: league } = await supabase.from("leagues").select("prize_pool, prize_split").single();

  let sent = 0;

  for (const member of members ?? []) {
    const profile = member.profile as unknown as { display_name: string; email: string } | null;
    if (!profile?.email) continue;

    // Dedup check
    const { data: existing } = await supabase
      .from("email_logs")
      .select("id")
      .eq("user_id", member.user_id)
      .eq("email_type", "matchday_summary")
      .eq("reference_id", dateRef)
      .single();

    if (existing) continue;

    const { data: todayPts } = await supabase
      .from("user_points")
      .select("points")
      .eq("user_id", member.user_id)
      .in("match_id", matchIds);

    const pointsToday = todayPts?.reduce((s, p) => s + p.points, 0) ?? 0;
    const myRank = rankings?.find((r) => r.user_id === member.user_id);
    const totalUsers = rankings?.length ?? 0;
    const prizeAmount = myRank && league?.prize_split?.[String(myRank.rank)]
      ? league.prize_pool * league.prize_split[String(myRank.rank)]
      : null;

    await sendEmail({
      to: profile.email,
      subject: `+${pointsToday} pts today — you're #${myRank?.rank ?? "?"} | Prode 2026`,
      html: matchdaySummaryHtml({
        displayName: profile.display_name,
        pointsToday,
        rank: myRank?.rank ?? 0,
        totalUsers,
        prizeAmount,
        appUrl,
      }),
    });

    await supabase.from("email_logs").insert({
      user_id: member.user_id,
      email_type: "matchday_summary",
      reference_id: dateRef,
    });

    sent++;
  }

  return NextResponse.json({ sent });
}
