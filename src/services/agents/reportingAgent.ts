import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { obfuscateCoordinates } from "@/utils/geo";
import { itemReportSchema, type ItemReportInput } from "@/utils/validation";
import type { Item } from "@/types/database";
import { recordAuditLog } from "@/services/audit";

export interface ReportingAgentResult {
  success: boolean;
  item?: Item;
  suspiciousReason?: string;
  error?: string;
}

/**
 * Reporting Agent:
 * Validates, organizes, obfuscates public coordinates, separates private ownership clues
 * into item_private_details, and stores the public-safe item report.
 */
export async function runReportingAgent(params: {
  reporterId: string;
  input: ItemReportInput;
  ipAddress?: string | null;
}): Promise<ReportingAgentResult> {
  const parsed = itemReportSchema.safeParse(params.input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors.map((e) => e.message).join("; "),
    };
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      success: false,
      error: "Database service role is not configured.",
    };
  }

  const data = parsed.data;
  const { approxLat, approxLng } = obfuscateCoordinates(data.lat, data.lng);

  // Check basic suspicious patterns (e.g. rapid duplicate posting)
  const { count: recentCount } = await admin
    .from("items")
    .select("id", { count: "exact", head: true })
    .eq("reporter_id", params.reporterId)
    .gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());

  let suspiciousReason: string | undefined;
  if ((recentCount ?? 0) >= 5) {
    suspiciousReason =
      "High-frequency reporting burst detected (5+ reports within 10 minutes).";
  }

  const { data: insertedItem, error: insertError } = await admin
    .from("items")
    .insert({
      reporter_id: params.reporterId,
      report_type: data.report_type,
      title: data.title,
      category: data.category,
      description: data.description,
      event_date: data.event_date,
      approximate_time: data.approximate_time || null,
      approximate_location: data.approximate_location,
      approx_lat: approxLat,
      approx_lng: approxLng,
      color: data.color || null,
      brand: data.brand || null,
      identifying_features: data.identifying_features || null,
      item_condition:
        data.report_type === "found" ? data.item_condition || null : null,
      contact_preference: data.contact_preference,
      status: "Reported",
      is_public: true,
      is_flagged: false,
      agent_metadata: {
        reporting_agent_version: "1.0",
        coordinates_obfuscated: approxLat !== null && approxLng !== null,
        processed_at: new Date().toISOString(),
      },
    })
    .select("*")
    .single();

  if (insertError || !insertedItem) {
    return {
      success: false,
      error: insertError?.message || "Failed to save item report.",
    };
  }

  // Strictly isolate private clues and exact coordinates
  const { error: privateError } = await admin
    .from("item_private_details")
    .insert({
      item_id: insertedItem.id,
      reporter_id: params.reporterId,
      private_ownership_clues: data.private_ownership_clues || null,
      exact_location: data.exact_location || null,
      exact_lat: data.lat ?? null,
      exact_lng: data.lng ?? null,
      private_contact_value: data.private_contact_value || null,
    });

  if (privateError) {
    await admin.from("items").delete().eq("id", insertedItem.id);
    return {
      success: false,
      error: "Failed to secure private ownership details.",
    };
  }

  await recordAuditLog({
    actorId: params.reporterId,
    actorRole: "user",
    action: "report_created",
    resourceType: "item",
    resourceId: insertedItem.id,
    details: { report_type: data.report_type, category: data.category },
    ipAddress: params.ipAddress,
  });

  return {
    success: true,
    item: insertedItem as Item,
    suspiciousReason,
  };
}
