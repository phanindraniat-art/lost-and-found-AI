import { getServerEnv } from "@/lib/env";

export interface EmailSendResult {
  sent: boolean;
  status: string;
  providerId?: string;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailSendResult> {
  const env = getServerEnv();

  if (!env.emailProviderApiKey) {
    return {
      sent: false,
      status:
        "Email not sent: EMAIL_PROVIDER_API_KEY is not configured. In-app notification recorded.",
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.emailProviderApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        sent: false,
        status: `Email provider error (HTTP ${response.status}): ${errorText.slice(0, 160)}`,
      };
    }

    const data = (await response.json()) as { id?: string };
    return {
      sent: true,
      status: "delivered_to_provider",
      providerId: data.id,
    };
  } catch (err) {
    return {
      sent: false,
      status: `Email dispatch failed: ${err instanceof Error ? err.message : "Unknown error"}`,
    };
  }
}
