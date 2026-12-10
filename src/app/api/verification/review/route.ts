import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { verificationReviewSchema } from "@/utils/validation";
import { advanceRecoveryCase } from "@/services/agents/recoveryAgent";
import { runNotificationAgent } from "@/services/agents/notificationAgent";
import { recordAuditLog } from "@/services/audit";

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

  const body = await request.json();
  const parsed = verificationReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors.map((e) => e.message).join("; ") },
      { status: 400 }
    );
  }

  const { data: challenge } = await admin
    .from("verification_challenges")
    .select("*")
    .eq("id", parsed.data.challenge_id)
    .maybeSingle();

  if (!challenge) {
    return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const isAdmin = profile?.role === "admin" || profile?.role === "moderator";
  if (challenge.owner_id !== user.id && !isAdmin) {
    return NextResponse.json(
      { error: "Only the item holder/finder or an administrator can finalize verification." },
      { status: 403 }
    );
  }

  await admin
    .from("verification_challenges")
    .update({
      status: parsed.data.decision,
      reviewed_by: user.id,
      decision_note: parsed.data.note || null,
    })
    .eq("id", challenge.id);

  const matchStatus =
    parsed.data.decision === "approved"
      ? "verified"
      : parsed.data.decision === "rejected"
        ? "rejected"
        : "escalated";

  await admin
    .from("matches")
    .update({ status: matchStatus })
    .eq("id", challenge.match_id);

  const { data: recoveryCase } = await admin
    .from("recovery_cases")
    .select("id")
    .eq("match_id", challenge.match_id)
    .maybeSingle();

  if (recoveryCase) {
    const newCaseStatus =
      parsed.data.decision === "approved"
        ? "Verification Approved"
        : parsed.data.decision === "rejected"
          ? "Rejected"
          : "Disputed";

    await advanceRecoveryCase({
      caseId: recoveryCase.id,
      actorId: user.id,
      actorLabel: isAdmin ? "Administrator" : profile?.full_name || "Finder",
      newStatus: newCaseStatus,
      note:
        parsed.data.note ||
        `Verification ${parsed.data.decision} after reviewing private ownership details.`,
    });
  }

  await runNotificationAgent({
    userId: challenge.claimant_id,
    type: "verification_updated",
    title: `Verification ${parsed.data.decision.toUpperCase()}`,
    message:
      parsed.data.decision === "approved"
        ? "Your ownership verification was approved. You may now schedule a safe public handover."
        : `Verification status updated to ${parsed.data.decision}.`,
    relatedMatchId: challenge.match_id,
    actionUrl: "/recovery",
  });

  await recordAuditLog({
    actorId: user.id,
    actorRole: profile?.role || "user",
    action: "verification_reviewed",
    resourceType: "verification_challenge",
    resourceId: challenge.id,
    details: { decision: parsed.data.decision },
  });

  return NextResponse.json({ status: parsed.data.decision });
}
