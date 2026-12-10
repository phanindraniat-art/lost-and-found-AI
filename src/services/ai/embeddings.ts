import { getServerEnv } from "@/lib/env";

export interface EmbeddingGenerationResult {
  imageEmbedding: number[] | null;
  textEmbedding: number[] | null;
  imageModel: string | null;
  textModel: string | null;
  status: "ready" | "partial" | "unavailable" | "error";
  errorMessage: string | null;
}

/**
 * Generates semantic text embeddings (1536-dim) and CLIP-compatible image embeddings (512-dim)
 * using configured external APIs (compatible with Vercel serverless functions).
 * Returns honest "unavailable" status if AI_EMBEDDING_API_KEY is not configured.
 */
export async function generateItemEmbeddings(params: {
  textInput: string;
  imageBuffer?: ArrayBuffer | null;
  imageMimeType?: string | null;
}): Promise<EmbeddingGenerationResult> {
  const env = getServerEnv();

  if (!env.aiEmbeddingApiKey) {
    return {
      imageEmbedding: null,
      textEmbedding: null,
      imageModel: null,
      textModel: null,
      status: "unavailable",
      errorMessage:
        "AI_EMBEDDING_API_KEY is not configured. Add credentials to enable live CLIP image and semantic text vectors.",
    };
  }

  let textEmbedding: number[] | null = null;
  let imageEmbedding: number[] | null = null;
  let textModel: string | null = null;
  let imageModel: string | null = null;
  const errors: string[] = [];

  // 1. Semantic Text Embedding (OpenAI-compatible endpoint)
  try {
    const textResp = await fetch(env.aiTextEmbeddingUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.aiEmbeddingApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiTextEmbeddingModel,
        input: params.textInput.slice(0, 8000),
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (textResp.ok) {
      const json = (await textResp.json()) as {
        data?: Array<{ embedding?: number[] }>;
        model?: string;
      };
      const vec = json.data?.[0]?.embedding;
      if (Array.isArray(vec) && vec.length === 1536) {
        textEmbedding = vec;
        textModel = json.model || env.aiTextEmbeddingModel;
      } else {
        errors.push("Unexpected text embedding vector dimension.");
      }
    } else {
      errors.push(`Text embedding provider returned HTTP ${textResp.status}.`);
    }
  } catch (err) {
    errors.push(
      `Text embedding error: ${err instanceof Error ? err.message : "Unknown error"}`
    );
  }

  // 2. CLIP Image Embedding (Hugging Face / CLIP-compatible inference endpoint)
  if (params.imageBuffer && env.aiClipEmbeddingUrl) {
    try {
      const clipResp = await fetch(env.aiClipEmbeddingUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.aiEmbeddingApiKey}`,
          "Content-Type": params.imageMimeType || "application/octet-stream",
        },
        body: params.imageBuffer,
        signal: AbortSignal.timeout(15000),
      });

      if (clipResp.ok) {
        const clipJson = await clipResp.json();
        const vec = Array.isArray(clipJson)
          ? Array.isArray(clipJson[0])
            ? clipJson[0]
            : clipJson
          : clipJson?.embedding;
        if (Array.isArray(vec) && vec.length === 512) {
          imageEmbedding = vec.map(Number);
          imageModel = "openai/clip-vit-base-patch32";
        } else {
          errors.push("CLIP endpoint did not return a 512-dim vector.");
        }
      } else {
        errors.push(`CLIP provider returned HTTP ${clipResp.status}.`);
      }
    } catch (err) {
      errors.push(
        `CLIP embedding error: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    }
  }

  let status: EmbeddingGenerationResult["status"] = "unavailable";
  if (textEmbedding && (imageEmbedding || !params.imageBuffer)) {
    status = "ready";
  } else if (textEmbedding || imageEmbedding) {
    status = "partial";
  } else if (errors.length > 0) {
    status = "error";
  }

  return {
    imageEmbedding,
    textEmbedding,
    imageModel,
    textModel,
    status,
    errorMessage: errors.length > 0 ? errors.join(" | ") : null,
  };
}
