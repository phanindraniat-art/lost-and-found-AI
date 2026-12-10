import type { IntegrationStatus } from "@/types/database";

function normalizeSupabaseUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() || "";
  if (!trimmed) return "";
  return trimmed.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
}

export function getPublicEnv() {
  return {
    supabaseUrl: normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
    appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  };
}

export function getServerEnv() {
  const pub = getPublicEnv();
  return {
    ...pub,
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "",
    aiEmbeddingApiKey: process.env.AI_EMBEDDING_API_KEY?.trim() || "",
    aiTextEmbeddingUrl:
      process.env.AI_TEXT_EMBEDDING_URL?.trim() ||
      "https://api.openai.com/v1/embeddings",
    aiTextEmbeddingModel:
      process.env.AI_TEXT_EMBEDDING_MODEL?.trim() || "text-embedding-3-small",
    aiClipEmbeddingUrl:
      process.env.AI_CLIP_EMBEDDING_URL?.trim() ||
      "https://router.huggingface.co/hf-inference/models/openai/clip-vit-base-patch32",
    emailProviderApiKey: process.env.EMAIL_PROVIDER_API_KEY?.trim() || "",
    emailFrom:
      process.env.EMAIL_FROM?.trim() || "FindIt AI <onboarding@resend.dev>",
    mapsApiKey: process.env.MAPS_API_KEY?.trim() || "",
  };
}

export function getIntegrationStatus(): IntegrationStatus {
  const env = getServerEnv();
  return {
    supabaseConfigured: Boolean(env.supabaseUrl && env.supabaseAnonKey),
    supabaseAdminConfigured: Boolean(
      env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey
    ),
    aiEmbeddingConfigured: Boolean(env.aiEmbeddingApiKey),
    emailConfigured: Boolean(env.emailProviderApiKey),
    mapsApiConfigured: Boolean(env.mapsApiKey),
    appUrl: env.appUrl,
  };
}
