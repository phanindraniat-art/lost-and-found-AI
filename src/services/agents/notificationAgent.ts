import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { NotificationType } from "@/types/database";
import { sendTransactionalEmail } from "@/services/notifications/email";

/**
 * Notification Agent:
 * Records in-app notifications and sends email notifications when enabled and configured.
 */
export async function runNotificationAgent(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedItemId?: string | null;
  relatedMatchId?: string | null;
  relatedCaseId?: string | null;
  actionUrl?: string | null;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const { data: prefs } = await admin
    .from("user_preferences")
    .select("email_notifications, in_app_notifications")
    .eq("user_id", params.userId)
    .maybeSingle();

  const { data: profile } = await admin
    .from("profiles")
    .select("email, full_name")
    .eq("id", params.userId)
    .maybeSingle();

  let emailSent = false;
  let emailStatus = "email_disabled_by_user";

  if (prefs?.email_notifications !== false && profile?.email) {
    const emailResult = await sendTransactionalEmail({
      to: profile.email,
      subject: `[FindIt AI] ${params.title}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#070d1f;color:#e2e8f0;padding:24px;border-radius:12px;">
          <h2 style="color:#38bdf8;margin:0 0 12px;">FindIt AI Notification</h2>
          <p style="margin:0 0 12px;font-size:15px;">Hello ${profile.full_name || "there"},</p>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">${params.message}</p>
          ${
            params.actionUrl
              ? `<p style="margin:16px 0;"><a href="${params.actionUrl}" style="background:#3b82f6;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">View in FindIt AI</a></p>`
              : ""
          }
          <p style="color:#94a3b8;font-size:12px;margin-top:24px;">Lost It? Find It. Return It. — FindIt AI Security & Recovery</p>
        </div>
      `,
    });
    emailSent = emailResult.sent;
    emailStatus = emailResult.status;
  }

  if (prefs?.in_app_notifications === false) {
    return { emailSent, emailStatus };
  }

  const { data: notification } = await admin
    .from("notifications")
    .insert({
      user_id: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      related_item_id: params.relatedItemId ?? null,
      related_match_id: params.relatedMatchId ?? null,
      related_case_id: params.relatedCaseId ?? null,
      action_url: params.actionUrl ?? null,
      email_sent: emailSent,
      email_status: emailStatus,
    })
    .select("*")
    .single();

  return notification;
}
