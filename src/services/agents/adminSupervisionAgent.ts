import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/services/audit";

/**
 * Admin Supervision Agent:
 * Flags suspicious reports, escalates disputed or locked verifications,
 * and populates the admin_reviews moderation queue.
 */
export async function runAdminSupervisionAgent(params: {
  targetType: "item" | "match" | "verification" | "recovery_case" | "user";
  targetId: string;
  reason: string;
  severity: "low" | "medium" | "high" | "critical";
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const { data: review } = await admin
    .from("admin_reviews")
    .insert({
      target_type: params.targetType,
      target_id: params.targetId,
      flagged_by: "Admin Supervision Agent",
      reason: params.reason,
      severity: params.severity,
      status: "open",
    })
    .select("*")
    .single();

  if (params.targetType === "item" && (params.severity === "high" || params.severity === "critical")) {
    await admin
      .from("items")
      .update({ is_flagged: true, flag_reason: params.reason })
      .eq("id", params.targetId);
  }

  await recordAuditLog({
    actorId: null,
    actorRole: "agent:admin_supervision",
    action: "supervision_escalation_created",
    resourceType: params.targetType,
    resourceId: params.targetId,
    details: { severity: params.severity, reason: params.reason },
  });

  return review;
}
