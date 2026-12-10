import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createVerificationChallenge } from "@/services/agents/verificationAgent";

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { match_id?: string };
  if (!body.match_id) {
    return NextResponse.json({ error: "match_id is required." }, { status: 400 });
  }

  const result = await createVerificationChallenge({
    matchId: body.match_id,
    requesterId: user.id,
  });

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ challenge: result.challenge }, { status: 201 });
}
