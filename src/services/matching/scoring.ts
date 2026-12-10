import type { Item } from "@/types/database";
import { clamp01 } from "@/utils/cn";
import { computeLocationSimilarity } from "@/utils/geo";

export const BASE_MATCH_WEIGHTS = {
  image: 0.4,
  description: 0.3,
  time: 0.15,
  location: 0.15,
} as const;

export interface MatchSignalsInput {
  imageScore: number | null;
  descriptionScore: number | null;
  timeScore: number | null;
  locationScore: number | null;
}

export interface WeightedScoreResult {
  overallScore: number;
  normalizedSignals: {
    imageScore: number | null;
    descriptionScore: number | null;
    timeScore: number | null;
    locationScore: number | null;
  };
  appliedWeights: Record<string, number>;
}

/**
 * Computes S = 0.40I + 0.30D + 0.15T + 0.15L.
 * If any signal is unavailable (null/undefined), reweights available signals proportionally
 * instead of assuming a perfect or zero score for missing data.
 */
export function computeWeightedMatchScore(
  signals: MatchSignalsInput
): WeightedScoreResult {
  const entries: Array<{
    key: keyof typeof BASE_MATCH_WEIGHTS;
    score: number | null;
    baseWeight: number;
  }> = [
    {
      key: "image",
      score:
        typeof signals.imageScore === "number"
          ? clamp01(signals.imageScore)
          : null,
      baseWeight: BASE_MATCH_WEIGHTS.image,
    },
    {
      key: "description",
      score:
        typeof signals.descriptionScore === "number"
          ? clamp01(signals.descriptionScore)
          : null,
      baseWeight: BASE_MATCH_WEIGHTS.description,
    },
    {
      key: "time",
      score:
        typeof signals.timeScore === "number"
          ? clamp01(signals.timeScore)
          : null,
      baseWeight: BASE_MATCH_WEIGHTS.time,
    },
    {
      key: "location",
      score:
        typeof signals.locationScore === "number"
          ? clamp01(signals.locationScore)
          : null,
      baseWeight: BASE_MATCH_WEIGHTS.location,
    },
  ];

  const available = entries.filter((e) => e.score !== null);
  const weightSum = available.reduce((acc, cur) => acc + cur.baseWeight, 0);

  if (weightSum <= 0 || available.length === 0) {
    return {
      overallScore: 0,
      normalizedSignals: {
        imageScore: null,
        descriptionScore: null,
        timeScore: null,
        locationScore: null,
      },
      appliedWeights: {},
    };
  }

  let total = 0;
  const appliedWeights: Record<string, number> = {};

  for (const item of available) {
    const normalizedWeight = item.baseWeight / weightSum;
    appliedWeights[item.key] = Number(normalizedWeight.toFixed(4));
    total += (item.score as number) * normalizedWeight;
  }

  return {
    overallScore: Number(clamp01(total).toFixed(4)),
    normalizedSignals: {
      imageScore: entries[0].score,
      descriptionScore: entries[1].score,
      timeScore: entries[2].score,
      locationScore: entries[3].score,
    },
    appliedWeights,
  };
}

/**
 * Computes cosine similarity normalized into [0, 1].
 */
export function cosineSimilarityNormalized(
  vecA: number[] | null | undefined,
  vecB: number[] | null | undefined
): number | null {
  if (!vecA || !vecB || vecA.length === 0 || vecA.length !== vecB.length) {
    return null;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return null;
  const cos = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return clamp01(cos);
}

/**
 * Computes normalized [0, 1] date/time compatibility between a lost item and a found item.
 * Found events occurring on or shortly after the lost date score highest;
 * found events significantly before the lost date are penalized.
 */
export function computeTimeCompatibility(
  lostDateStr: string,
  foundDateStr: string
): number | null {
  const lostMs = Date.parse(lostDateStr);
  const foundMs = Date.parse(foundDateStr);
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) return null;

  const diffDays = (foundMs - lostMs) / (1000 * 60 * 60 * 24);

  // Found more than 3 days BEFORE the item was reported lost -> very unlikely
  if (diffDays < -3) {
    return clamp01(Math.exp(diffDays / 2) * 0.2);
  }
  // Slight tolerance for date uncertainty (-3 to 0 days)
  if (diffDays < 0) {
    return clamp01(0.75 + diffDays * 0.1);
  }
  // Found on or after lost date: exponential decay over 30-day window
  return clamp01(Math.exp(-diffDays / 21));
}

function tokenize(text: string): Set<string> {
  const stopWords = new Set([
    "the",
    "and",
    "with",
    "for",
    "was",
    "lost",
    "found",
    "near",
    "around",
    "item",
    "this",
    "that",
    "from",
    "into",
    "have",
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !stopWords.has(w))
  );
}

/**
 * Deterministic lexical & attribute similarity fallback when semantic embedding credentials are unavailable.
 * Combines description token overlap, category compatibility, color, and brand signals.
 */
export function computeLexicalDescriptionScore(
  lostItem: Pick<
    Item,
    "title" | "category" | "description" | "color" | "brand" | "identifying_features"
  >,
  foundItem: Pick<
    Item,
    "title" | "category" | "description" | "color" | "brand" | "identifying_features"
  >
): number {
  const textA = `${lostItem.title} ${lostItem.description} ${lostItem.identifying_features ?? ""}`;
  const textB = `${foundItem.title} ${foundItem.description} ${foundItem.identifying_features ?? ""}`;

  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  let overlap = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) overlap += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  const lexicalScore = union > 0 ? overlap / union : 0;

  const categoryMatch =
    lostItem.category.toLowerCase() === foundItem.category.toLowerCase() ? 1 : 0.15;

  let colorBonus = 0.5;
  if (lostItem.color && foundItem.color) {
    colorBonus =
      lostItem.color.trim().toLowerCase() ===
      foundItem.color.trim().toLowerCase()
        ? 1
        : 0.1;
  }

  let brandBonus = 0.5;
  if (lostItem.brand && foundItem.brand) {
    brandBonus =
      lostItem.brand.trim().toLowerCase() ===
      foundItem.brand.trim().toLowerCase()
        ? 1
        : 0.1;
  }

  return clamp01(
    lexicalScore * 0.5 + categoryMatch * 0.25 + colorBonus * 0.125 + brandBonus * 0.125
  );
}

export interface CandidateEvaluation {
  lostItem: Item;
  foundItem: Item;
  imageEmbeddingScore: number | null;
  textEmbeddingScore: number | null;
  aiEmbeddingsActive: boolean;
}

export function evaluateCandidateMatch(input: CandidateEvaluation) {
  const { lostItem, foundItem, imageEmbeddingScore, textEmbeddingScore, aiEmbeddingsActive } =
    input;

  const lexicalScore = computeLexicalDescriptionScore(lostItem, foundItem);

  // If semantic text embeddings are available, blend 75% semantic + 25% structured attribute compatibility.
  // Otherwise use lexical/attribute score and mark aiProviderStatus honestly.
  const descriptionScore =
    typeof textEmbeddingScore === "number"
      ? clamp01(textEmbeddingScore * 0.75 + lexicalScore * 0.25)
      : lexicalScore;

  const timeScore = computeTimeCompatibility(
    lostItem.event_date,
    foundItem.event_date
  );

  const locationScore = computeLocationSimilarity(
    lostItem.approx_lat,
    lostItem.approx_lng,
    lostItem.approximate_location,
    foundItem.approx_lat,
    foundItem.approx_lng,
    foundItem.approximate_location
  );

  const weighted = computeWeightedMatchScore({
    imageScore: imageEmbeddingScore,
    descriptionScore,
    timeScore,
    locationScore,
  });

  const characteristics: string[] = [];
  if (lostItem.category === foundItem.category) {
    characteristics.push(`Category match: ${lostItem.category}`);
  }
  if (
    lostItem.color &&
    foundItem.color &&
    lostItem.color.trim().toLowerCase() === foundItem.color.trim().toLowerCase()
  ) {
    characteristics.push(`Color match: ${lostItem.color}`);
  }
  if (
    lostItem.brand &&
    foundItem.brand &&
    lostItem.brand.trim().toLowerCase() === foundItem.brand.trim().toLowerCase()
  ) {
    characteristics.push(`Brand match: ${lostItem.brand}`);
  }
  if (typeof timeScore === "number" && timeScore >= 0.7) {
    characteristics.push("Close timeframe alignment");
  }
  if (typeof locationScore === "number" && locationScore >= 0.6) {
    characteristics.push("Proximate geographic area");
  }
  if (typeof imageEmbeddingScore === "number" && imageEmbeddingScore >= 0.7) {
    characteristics.push("Strong CLIP visual embedding similarity");
  }

  const aiProviderStatus = aiEmbeddingsActive
    ? typeof imageEmbeddingScore === "number" && typeof textEmbeddingScore === "number"
      ? "live_clip_and_semantic"
      : typeof textEmbeddingScore === "number"
        ? "live_semantic_text_only"
        : "live_clip_image_only"
    : "unavailable_metadata_fallback";

  const explanationParts: string[] = [
    `Weighted score ${(weighted.overallScore * 100).toFixed(1)}% computed using normalized available signals.`,
  ];
  if (weighted.normalizedSignals.imageScore === null) {
    explanationParts.push(
      "Visual CLIP signal unavailable (weights dynamically reweighted across available signals)."
    );
  }
  if (!aiEmbeddingsActive) {
    explanationParts.push(
      "Live AI embedding API is not configured; description comparison uses deterministic lexical & attribute overlap."
    );
  }
  explanationParts.push(
    "Candidate match only — ownership verification is required before handover."
  );

  return {
    overallScore: weighted.overallScore,
    imageScore: weighted.normalizedSignals.imageScore,
    descriptionScore: weighted.normalizedSignals.descriptionScore,
    timeScore: weighted.normalizedSignals.timeScore,
    locationScore: weighted.normalizedSignals.locationScore,
    appliedWeights: weighted.appliedWeights,
    matchingCharacteristics: characteristics,
    aiProviderStatus,
    explanation: explanationParts.join(" "),
  };
}
