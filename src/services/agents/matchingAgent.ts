import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { evaluateCandidateMatch } from "@/services/matching/scoring";
import type { Item, MatchRecord } from "@/types/database";

export interface MatchingAgentResult {
  matchesCreated: MatchRecord[];
  evaluatedCount: number;
  aiEmbeddingsUsed: boolean;
}

/**
 * Matching Agent:
 * Searches opposite-type active items, fetches pgvector similarities when available,
 * computes normalized weighted scores S = 0.40I + 0.30D + 0.15T + 0.15L with dynamic reweighting,
 * and saves candidate matches above threshold.
 */
export async function runMatchingAgent(params: {
  sourceItem: Item;
  minThreshold?: number;
}): Promise<MatchingAgentResult> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return { matchesCreated: [], evaluatedCount: 0, aiEmbeddingsUsed: false };
  }

  const threshold = params.minThreshold ?? 0.45;
  const oppositeType = params.sourceItem.report_type === "lost" ? "found" : "lost";

  // Check if source item has embeddings
  const { data: sourceEmb } = await admin
    .from("item_embeddings")
    .select("image_embedding, text_embedding, embedding_status")
    .eq("item_id", params.sourceItem.id)
    .maybeSingle();

  const vectorSimMap = new Map<
    string,
    { imageSim: number | null; textSim: number | null }
  >();
  let aiEmbeddingsUsed = false;

  if (
    sourceEmb &&
    (sourceEmb.image_embedding !== null || sourceEmb.text_embedding !== null)
  ) {
    aiEmbeddingsUsed = true;
    const { data: vecRows } = await admin.rpc("match_items_by_embedding", {
      p_source_item_id: params.sourceItem.id,
      p_target_report_type: oppositeType,
      p_image_embedding: sourceEmb.image_embedding,
      p_text_embedding: sourceEmb.text_embedding,
      p_limit: 25,
    });

    if (Array.isArray(vecRows)) {
      for (const row of vecRows as Array<{
        item_id: string;
        image_similarity: number | null;
        text_similarity: number | null;
      }>) {
        vectorSimMap.set(row.item_id, {
          imageSim: row.image_similarity,
          textSim: row.text_similarity,
        });
      }
    }
  }

  const { data: candidates } = await admin
    .from("items")
    .select("*")
    .eq("report_type", oppositeType)
    .eq("is_flagged", false)
    .not("status", "in", '("Successfully Recovered","Rejected","Cancelled")')
    .neq("reporter_id", params.sourceItem.reporter_id)
    .order("created_at", { ascending: false })
    .limit(40);

  if (!candidates || candidates.length === 0) {
    return { matchesCreated: [], evaluatedCount: 0, aiEmbeddingsUsed };
  }

  const matchesCreated: MatchRecord[] = [];

  for (const candidateRow of candidates) {
    const candidate = candidateRow as Item;
    const lostItem =
      params.sourceItem.report_type === "lost" ? params.sourceItem : candidate;
    const foundItem =
      params.sourceItem.report_type === "found" ? params.sourceItem : candidate;

    const vecScores = vectorSimMap.get(candidate.id);
    const evaluation = evaluateCandidateMatch({
      lostItem,
      foundItem,
      imageEmbeddingScore: vecScores?.imageSim ?? null,
      textEmbeddingScore: vecScores?.textSim ?? null,
      aiEmbeddingsActive: aiEmbeddingsUsed,
    });

    if (evaluation.overallScore < threshold) {
      continue;
    }

    const { data: upsertedMatch } = await admin
      .from("matches")
      .upsert(
        {
          lost_item_id: lostItem.id,
          found_item_id: foundItem.id,
          overall_score: evaluation.overallScore,
          image_score: evaluation.imageScore,
          description_score: evaluation.descriptionScore,
          time_score: evaluation.timeScore,
          location_score: evaluation.locationScore,
          applied_weights: evaluation.appliedWeights,
          explanation: evaluation.explanation,
          matching_characteristics: evaluation.matchingCharacteristics,
          ai_provider_status: evaluation.aiProviderStatus,
          status: "pending",
        },
        { onConflict: "lost_item_id,found_item_id" }
      )
      .select("*")
      .single();

    if (upsertedMatch) {
      matchesCreated.push(upsertedMatch as MatchRecord);
    }
  }

  if (matchesCreated.length > 0 && params.sourceItem.status === "Reported") {
    await admin
      .from("items")
      .update({ status: "Potential Match" })
      .eq("id", params.sourceItem.id);
  }

  return {
    matchesCreated,
    evaluatedCount: candidates.length,
    aiEmbeddingsUsed,
  };
}
