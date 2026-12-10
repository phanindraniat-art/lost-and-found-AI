import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { generateItemEmbeddings } from "@/services/ai/embeddings";
import type { Item } from "@/types/database";

export interface VisionAgentResult {
  status: "ready" | "partial" | "unavailable" | "error";
  hasImageEmbedding: boolean;
  hasTextEmbedding: boolean;
  errorMessage: string | null;
}

/**
 * Vision Agent:
 * Processes uploaded primary image + item text to produce CLIP & semantic embeddings
 * and stores them in pgvector (item_embeddings). Never fabricates vectors.
 */
export async function runVisionAgent(params: {
  item: Item;
  primaryImageBuffer?: ArrayBuffer | null;
  primaryImageMimeType?: string | null;
}): Promise<VisionAgentResult> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      status: "unavailable",
      hasImageEmbedding: false,
      hasTextEmbedding: false,
      errorMessage: "Database admin client not configured.",
    };
  }

  const textInput = [
    params.item.title,
    params.item.category,
    params.item.brand ? `Brand: ${params.item.brand}` : "",
    params.item.color ? `Color: ${params.item.color}` : "",
    params.item.description,
    params.item.identifying_features
      ? `Features: ${params.item.identifying_features}`
      : "",
    `Area: ${params.item.approximate_location}`,
  ]
    .filter(Boolean)
    .join(" | ");

  const embeddingResult = await generateItemEmbeddings({
    textInput,
    imageBuffer: params.primaryImageBuffer,
    imageMimeType: params.primaryImageMimeType,
  });

  await admin.from("item_embeddings").upsert(
    {
      item_id: params.item.id,
      image_embedding: embeddingResult.imageEmbedding
        ? `[${embeddingResult.imageEmbedding.join(",")}]`
        : null,
      text_embedding: embeddingResult.textEmbedding
        ? `[${embeddingResult.textEmbedding.join(",")}]`
        : null,
      image_model: embeddingResult.imageModel,
      text_model: embeddingResult.textModel,
      embedding_status: embeddingResult.status,
      error_message: embeddingResult.errorMessage,
    },
    { onConflict: "item_id" }
  );

  await admin
    .from("items")
    .update({
      agent_metadata: {
        ...(params.item.agent_metadata || {}),
        vision_agent_status: embeddingResult.status,
        vision_processed_at: new Date().toISOString(),
      },
    })
    .eq("id", params.item.id);

  return {
    status: embeddingResult.status,
    hasImageEmbedding: Boolean(embeddingResult.imageEmbedding),
    hasTextEmbedding: Boolean(embeddingResult.textEmbedding),
    errorMessage: embeddingResult.errorMessage,
  };
}
