import { Alert } from "@/components/ui/alert";
import type { IntegrationStatus } from "@/types/database";

export function SetupBanner({ status }: { status: IntegrationStatus }) {
  const missing: string[] = [];
  if (!status.supabaseConfigured) {
    missing.push("Supabase (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY)");
  } else if (!status.supabaseAdminConfigured) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }
  if (!status.aiEmbeddingConfigured) {
    missing.push("AI_EMBEDDING_API_KEY (CLIP & semantic embeddings)");
  }
  if (!status.emailConfigured) {
    missing.push("EMAIL_PROVIDER_API_KEY (transactional emails)");
  }

  if (missing.length === 0) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
      <Alert
        variant={status.supabaseConfigured ? "info" : "warning"}
        title={
          status.supabaseConfigured
            ? "Optional Integrations Pending Configuration"
            : "Database Connection Required"
        }
      >
        <span>
          {status.supabaseConfigured
            ? "Core database & auth are connected. Unconfigured integrations operate in honest unavailable/fallback mode: "
            : "Connect your Supabase project in .env.local or Vercel Environment Variables to enable live auth, uploads, and database queries. Missing: "}
        </span>
        <span className="font-mono text-xs">{missing.join(" • ")}</span>
      </Alert>
    </div>
  );
}
