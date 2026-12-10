import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { runMatchingAgent } from "@/services/agents/matchingAgent";
import { checkRateLimit } from "@/utils/rate-limit";
import type { Item } from "@/types/database";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ matches: [] }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: matches, error } = await supabase
    .from("matches")
    .select(
      `
      *,
      lost_item:items!matches_lost_item_id_fkey(*, images:item_images(*)),
      found_item:items!matches_found_item_id_fkey(*, images:item_images(*))
    `
    )
    .order("overall_score", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ matches: matches ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Database service unavailable." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = checkRateLimit(`match:${user.id}`, 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many matching requests. Try again shortly." },
      { status: 429 }
    );
  }

  const body = (await request.json()) as { item_id?: string };
  if (!body.item_id) {
    return NextResponse.json({ error: "item_id is required." }, { status: 400 });
  }

  const { data: item } = await admin
    .from("items")
    .select("*")
    .eq("id", body.item_id)
    .maybeSingle();

  if (!item) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  if (item.reporter_id !== user.id) {
    return NextResponse.json(
      { error: "You can only run AI matching on your own reports." },
      { status: 403 }
    );
  }

  const result = await runMatchingAgent({
    sourceItem: item as Item,
    minThreshold: 0.45,
  });

  return NextResponse.json({
    matchesCreated: result.matchesCreated.length,
    evaluatedCount: result.evaluatedCount,
    aiEmbeddingsUsed: result.aiEmbeddingsUsed,
    matches: result.matchesCreated,
  });
}
