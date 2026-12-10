import { runReportingAgent } from "@/services/agents/reportingAgent";
import { runVisionAgent } from "@/services/agents/visionAgent";
import { runMatchingAgent } from "@/services/agents/matchingAgent";
import { runNotificationAgent } from "@/services/agents/notificationAgent";
import { runAdminSupervisionAgent } from "@/services/agents/adminSupervisionAgent";
import type { ItemReportInput } from "@/utils/validation";

/**
 * Coordinates the full multi-agent pipeline when a user submits a lost or found item:
 * Reporting Agent -> Vision Agent -> Matching Agent -> Notification Agent -> Admin Supervision Agent.
 */
export async function orchestrateNewReportPipeline(params: {
  reporterId: string;
  input: ItemReportInput;
  primaryImageBuffer?: ArrayBuffer | null;
  primaryImageMimeType?: string | null;
  ipAddress?: string | null;
}) {
  // 1. Reporting Agent
  const reportingResult = await runReportingAgent({
    reporterId: params.reporterId,
    input: params.input,
    ipAddress: params.ipAddress,
  });

  if (!reportingResult.success || !reportingResult.item) {
    return {
      success: false,
      error: reportingResult.error || "Report validation failed.",
    };
  }

  const item = reportingResult.item;

  // 2. Admin Supervision Agent check if reporting burst flagged
  if (reportingResult.suspiciousReason) {
    await runAdminSupervisionAgent({
      targetType: "item",
      targetId: item.id,
      reason: reportingResult.suspiciousReason,
      severity: "medium",
    });
  }

  // 3. Vision Agent (CLIP + semantic embeddings)
  const visionResult = await runVisionAgent({
    item,
    primaryImageBuffer: params.primaryImageBuffer,
    primaryImageMimeType: params.primaryImageMimeType,
  });

  // 4. Matching Agent
  const matchingResult = await runMatchingAgent({
    sourceItem: item,
    minThreshold: 0.45,
  });

  // 5. Notification Agent for top matches
  if (matchingResult.matchesCreated.length > 0) {
    await runNotificationAgent({
      userId: params.reporterId,
      type: "match_detected",
      title: `${matchingResult.matchesCreated.length} Potential Match${matchingResult.matchesCreated.length > 1 ? "es" : ""} Detected`,
      message: `FindIt AI detected ${matchingResult.matchesCreated.length} candidate match(es) for "${item.title}". Review and start ownership verification.`,
      relatedItemId: item.id,
      relatedMatchId: matchingResult.matchesCreated[0].id,
      actionUrl: "/matches",
    });
  }

  return {
    success: true,
    item,
    visionStatus: visionResult.status,
    visionError: visionResult.errorMessage,
    matchesCount: matchingResult.matchesCreated.length,
    matches: matchingResult.matchesCreated,
  };
}
