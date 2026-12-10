import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function recordAuditLog(params: {
  actorId?: string | null;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return;

  await admin.from("audit_logs").insert({
    actor_id: params.actorId ?? null,
    actor_role: params.actorRole ?? "system",
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId ?? null,
    details: params.details ?? {},
    ip_address: params.ipAddress ?? null,
  });
}
