import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const service = createServiceClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Check user doesn't already admin a league (use service to bypass RLS)
  const { data: existing } = await service
    .from("leagues")
    .select("id")
    .eq("admin_id", user.id)
    .single();

  if (existing) {
    return NextResponse.json({ error: "You already have a league" }, { status: 400 });
  }

  const body = await request.json();
  const { name, entry_fee, split1, split2, split3 } = body;

  if (!name || typeof entry_fee !== "number") {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const total = (split1 ?? 60) + (split2 ?? 30) + (split3 ?? 10);
  if (total !== 100) {
    return NextResponse.json({ error: "Prize split must total 100%" }, { status: 400 });
  }

  const prize_split = {
    "1": (split1 ?? 60) / 100,
    "2": (split2 ?? 30) / 100,
    "3": (split3 ?? 10) / 100,
  };

  const { data: league, error } = await service
    .from("leagues")
    .insert({ name, entry_fee, prize_pool: 0, prize_split, admin_id: user.id })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Add admin as first member
  await service
    .from("league_members")
    .insert({ league_id: league.id, user_id: user.id });

  return NextResponse.json({ league });
}
