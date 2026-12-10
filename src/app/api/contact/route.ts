import { NextResponse, type NextRequest } from "next/server";
import { contactFormSchema } from "@/utils/validation";
import { checkRateLimit } from "@/utils/rate-limit";
import { recordAuditLog } from "@/services/audit";
import { sendTransactionalEmail } from "@/services/notifications/email";

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`contact:${ip}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many messages sent. Please wait before trying again." },
      { status: 429 }
    );
  }

  const body = await request.json();
  const parsed = contactFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors.map((e) => e.message).join("; ") },
      { status: 400 }
    );
  }

  await recordAuditLog({
    actorId: null,
    actorRole: "visitor",
    action: "contact_message_received",
    resourceType: "support",
    details: {
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
    },
    ipAddress: ip,
  });

  const emailRes = await sendTransactionalEmail({
    to: parsed.data.email,
    subject: `[FindIt AI Support] Received: ${parsed.data.subject}`,
    html: `<p>Hi ${parsed.data.name},</p><p>We received your inquiry regarding <strong>${parsed.data.subject}</strong> and logged it for our support team.</p>`,
  });

  return NextResponse.json({
    received: true,
    emailSent: emailRes.sent,
    emailStatus: emailRes.status,
  });
}
