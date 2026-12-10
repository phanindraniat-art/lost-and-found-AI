import { requireAuth } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { NotificationsCenter } from "@/features/notifications/NotificationsCenter";
import type { NotificationRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const [auth, integrations, supabase] = await Promise.all([
    requireAuth("/notifications"),
    Promise.resolve(getIntegrationStatus()),
    createServerSupabaseClient(),
  ]);

  let notifications: NotificationRecord[] = [];
  if (supabase && auth.userId) {
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    notifications = (data as NotificationRecord[]) ?? [];
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Notification Center</h1>
        <p className="mt-1 text-sm text-slate-400">
          Real-time match detections, verification updates, and safe handover
          schedules.
        </p>
      </div>

      <NotificationsCenter
        initialNotifications={notifications}
        emailConfigured={integrations.emailConfigured}
      />
    </div>
  );
}
