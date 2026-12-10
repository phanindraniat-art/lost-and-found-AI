import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { advanceRecoveryCase } from "@/services/agents/recoveryAgent";
import { runAdminSupervisionAgent } from "@/services/agents/adminSupervisionAgent";
import { handoverScheduleSchema } from "@/utils/validation";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ cases: [] }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: cases, error } = await supabase
    .from("recovery_cases")
    .select(
      `
      *,
      lost_item:items!recovery_cases_lost_item_id_fkey(*),
      found_item:items!recovery_cases_found_item_id_fkey(*)
    `
    )
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ cases: cases ?? [] });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    action?: "schedule_handover" | "confirm_recovered" | "dispute" | "cancel";
    case_id?: string;
    handover_location?: string;
    handover_scheduled_at?: string;
    handover_notes?: string;
    reason?: string;
  };

  if (!body.case_id || !body.action) {
    return NextResponse.json(
      { error: "case_id and action are required." },
      { status: 400 }
    );
  }

  const { data: recoveryCase } = await admin
    .from("recovery_cases")
    .select("*")
    .eq("id", body.case_id)
    .maybeSingle();

  if (!recoveryCase) {
    return NextResponse.json({ error: "Recovery case not found." }, { status: 404 });
  }

  if (
    recoveryCase.owner_id !== user.id &&
    recoveryCase.finder_id !== user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const actorLabel = profile?.full_name || "Participant";

  if (body.action === "schedule_handover") {
    if (
      recoveryCase.status !== "Verification Approved" &&
      recoveryCase.status !== "Handover Scheduled"
    ) {
      return NextResponse.json(
        { error: "Handover can only be scheduled after ownership verification is approved." },
        { status: 400 }
      );
    }
    const parsed = handoverScheduleSchema.safeParse({
      case_id: body.case_id,
      handover_location: body.handover_location,
      handover_scheduled_at: body.handover_scheduled_at,
      handover_notes: body.handover_notes,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors.map((e) => e.message).join("; ") },
        { status: 400 }
      );
    }

    const res = await advanceRecoveryCase({
      caseId: recoveryCase.id,
      actorId: user.id,
      actorLabel,
      newStatus: "Handover Scheduled",
      note: `Safe public handover scheduled at ${parsed.data.handover_location}.`,
      handoverLocation: parsed.data.handover_location,
      handoverScheduledAt: parsed.data.handover_scheduled_at,
      handoverNotes: parsed.data.handover_notes,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ recoveryCase: res.recoveryCase });
  }

  if (body.action === "confirm_recovered") {
    if (
      recoveryCase.status !== "Verification Approved" &&
      recoveryCase.status !== "Handover Scheduled"
    ) {
      return NextResponse.json(
        { error: "Cannot confirm recovery prior to verification approval." },
        { status: 400 }
      );
    }
    const res = await advanceRecoveryCase({
      caseId: recoveryCase.id,
      actorId: user.id,
      actorLabel,
      newStatus: "Successfully Recovered",
      note: "Item handover confirmed and marked as Successfully Recovered.",
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ recoveryCase: res.recoveryCase });
  }

  if (body.action === "dispute") {
    const reason = body.reason?.trim() || "Participant raised a dispute.";
    const res = await advanceRecoveryCase({
      caseId: recoveryCase.id,
      actorId: user.id,
      actorLabel,
      newStatus: "Disputed",
      note: `Dispute opened: ${reason}`,
    });
    await runAdminSupervisionAgent({
      targetType: "recovery_case",
      targetId: recoveryCase.id,
      reason,
      severity: "high",
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ recoveryCase: res.recoveryCase });
  }

  if (body.action === "cancel") {
    const res = await advanceRecoveryCase({
      caseId: recoveryCase.id,
      actorId: user.id,
      actorLabel,
      newStatus: "Cancelled",
      note: body.reason?.trim() || "Recovery case cancelled by participant.",
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ recoveryCase: res.recoveryCase });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    case_id?: string;
    content?: string;
  };
  const content = body.content?.trim();
  if (!body.case_id || !content || content.length > 2000) {
    return NextResponse.json(
      { error: "Valid case_id and message content are required." },
      { status: 400 }
    );
  }

  const { data: recoveryCase } = await admin
    .from("recovery_cases")
    .select("id, owner_id, finder_id")
    .eq("id", body.case_id)
    .maybeSingle();

  if (
    !recoveryCase ||
    (recoveryCase.owner_id !== user.id && recoveryCase.finder_id !== user.id)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: msg, error } = await admin
    .from("messages")
    .insert({
      recovery_case_id: recoveryCase.id,
      sender_id: user.id,
      content,
      is_system: false,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: msg }, { status: 201 });
}
