import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { NextResponse } from "next/server";
import { Round } from "@/types";

// API-Football league ID for FIFA World Cup
const WC_LEAGUE_ID = 1;
const WC_SEASON = 2026;

function mapRound(roundStr: string): Round | null {
  const r = roundStr.toLowerCase();
  if (r.includes("group")) return "group";
  if (r.includes("round of 32")) return "round_of_32";
  if (r.includes("round of 16")) return "round_of_16";
  if (r.includes("quarter")) return "quarterfinal";
  if (r.includes("semi")) return "semifinal";
  if (r.includes("3rd") || r.includes("third")) return "third_place";
  if (r.includes("final")) return "final";
  return null;
}

function extractGroup(roundStr: string): string | null {
  const match = roundStr.match(/group\s+([a-z])/i);
  return match ? `Group ${match[1].toUpperCase()}` : null;
}

function teamFlag(countryCode: string): string {
  // Convert 2-letter country code to flag emoji
  return countryCode
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

export async function POST(request: Request) {
  const supabase = await createClient();

  // Auth + admin check
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const service = createServiceClient();

  const { data: league } = await service
    .from("leagues")
    .select("id")
    .eq("admin_id", user.id)
    .single();

  if (!league) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Fetch fixtures from API-Football
  const res = await fetch(
    `https://v3.football.api-sports.io/fixtures?league=${WC_LEAGUE_ID}&season=${WC_SEASON}`,
    { headers: { "x-apisports-key": process.env.API_FOOTBALL_KEY! } }
  );

  if (!res.ok) {
    return NextResponse.json({ error: "API-Football request failed" }, { status: 502 });
  }

  const data = await res.json();
  const fixtures = data?.response ?? [];

  if (!fixtures.length) {
    return NextResponse.json({ error: "No fixtures returned from API-Football" }, { status: 404 });
  }

  const rows = [];

  for (const f of fixtures) {
    const roundStr: string = f.league?.round ?? "";
    const round = mapRound(roundStr);
    if (!round) continue;

    const homeCode: string = f.teams?.home?.country ?? f.teams?.home?.code ?? "";
    const awayCode: string = f.teams?.away?.country ?? f.teams?.away?.code ?? "";

    rows.push({
      home_team: f.teams?.home?.name ?? "TBD",
      away_team: f.teams?.away?.name ?? "TBD",
      home_flag: homeCode ? teamFlag(homeCode.slice(0, 2)) : "🏳️",
      away_flag: awayCode ? teamFlag(awayCode.slice(0, 2)) : "🏳️",
      kickoff_at: f.fixture?.date ?? null,
      round,
      group_name: extractGroup(roundStr),
      api_football_id: f.fixture?.id ?? null,
      status: "scheduled",
      predictions_open: false,
    });
  }

  const { error } = await service
    .from("matches")
    .upsert(rows, { onConflict: "api_football_id", ignoreDuplicates: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ seeded: rows.length });
}
