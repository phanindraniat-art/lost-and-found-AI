import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { RecoveryStatus, TimelineEntry } from "@/types/database";
import { runNotificationAgent } from "@/services/agents/notificationAgent";
import { recordAuditLog } from "@/services/audit";

/**
 * Recovery Agent:
 * Coordinates safe return workflows, handover scheduling, mutual recovery confirmation,
 * and immutable recovery timeline transitions.
 */
export async function advanceRecoveryCase(params: {
  caseId: string;
  actorId: string;
  actorLabel: string;
  newStatus: RecoveryStatus;
  note: string;
  handoverLocation?: string;
  handoverScheduledAt?: string;
  handoverNotes?: string;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { error: "Database service unavailable." };

  const { data: existingCase } = await admin
    .from("recovery_cases")
    .select("*")
    .eq("id", params.caseId)
    .maybeSingle();

  if (!existingCase) return { error: "Recovery case not found." };

  const currentTimeline: TimelineEntry[] = Array.isArray(existingCase.timeline)
    ? existingCase.timeline
    : [];

  const nextTimeline: TimelineEntry[] = [
    ...currentTimeline,
    {
      status: params.newStatus,
      timestamp: new Date().toISOString(),
      actor: params.actorLabel,
      note: params.note,
    },
  ];

  const updatePayload: Record<string, unknown> = {
    status: params.newStatus,
    timeline: nextTimeline,
  };

  if (params.handoverLocation) {
    updatePayload.handover_location = params.handoverLocation;
  }
  if (params.handoverScheduledAt) {
    updatePayload.handover_scheduled_at = params.handoverScheduledAt;
  }
  if (params.handoverNotes !== undefined) {
    updatePayload.handover_notes = params.handoverNotes;
  }
  if (params.newStatus === "Successfully Recovered") {
    if (params.actorId === existingCase.owner_id) {
      updatePayload.owner_confirmed_at = new Date().toISOString();
    }
    if (params.actorId === existingCase.finder_id) {
      updatePayload.finder_confirmed_at = new Date().toISOString();
    }
  }

  const { data: updatedCase, error } = await admin
    .from("recovery_cases")
    .update(updatePayload)
    .eq("id", params.caseId)
    .select("*")
    .single();

  if (error || !updatedCase) {
    return { error: error?.message || "Failed to update recovery case." };
  }

  const itemIds = [existingCase.lost_item_id, existingCase.found_item_id].filter(
    Boolean
  ) as string[];

  if (itemIds.length > 0) {
    await admin.from("items").update({ status: params.newStatus }).in("id", itemIds);
  }

  const recipients = [existingCase.owner_id, existingCase.finder_id].filter(
    (id): id is string => Boolean(id && id !== params.actorId)
  );

  for (const recipientId of recipients) {
    await runNotificationAgent({
      userId: recipientId,
      type:
        params.newStatus === "Handover Scheduled"
          ? "handover_scheduled"
          : params.newStatus === "Successfully Recovered"
            ? "item_recovered"
            : "verification_updated",
      title: `Recovery Update: ${params.newStatus}`,
      message: params.note,
      relatedCaseId: existingCase.id,
      relatedMatchId: existingCase.match_id,
      actionUrl: "/recovery",
    });
  }

  await recordAuditLog({
    actorId: params.actorId,
    actorRole: "user",
    action: "recovery_status_updated",
    resourceType: "recovery_case",
    resourceId: existingCase.id,
    details: { status: params.newStatus, note: params.note },
  });

  return { recoveryCase: updatedCase };
}
