import { describe, expect, it } from "vitest";
import {
  computeWeightedMatchScore,
  computeTimeCompatibility,
  cosineSimilarityNormalized,
  evaluateCandidateMatch,
} from "@/services/matching/scoring";
import type { Item } from "@/types/database";

function makeItem(overrides: Partial<Item>): Item {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    reporter_id: "00000000-0000-0000-0000-000000000010",
    report_type: "lost",
    title: "Black Sony Headphones",
    category: "Electronics & Devices",
    description: "Matte black WH-1000XM5 wireless noise cancelling headphones in gray case",
    event_date: "2026-10-01",
    approximate_time: "14:00",
    event_timestamp: null,
    approximate_location: "Central Transit Station",
    approx_lat: 37.775,
    approx_lng: -122.415,
    color: "Black",
    brand: "Sony",
    identifying_features: "Small scuff on right earcup",
    item_condition: null,
    contact_preference: "in_app",
    status: "Reported",
    is_public: true,
    is_flagged: false,
    flag_reason: null,
    agent_metadata: {},
    created_at: "2026-10-01T15:00:00Z",
    updated_at: "2026-10-01T15:00:00Z",
    ...overrides,
  };
}

describe("AI Matching Weighted Scoring Engine", () => {
  it("computes exact S = 0.40I + 0.30D + 0.15T + 0.15L when all signals are present", () => {
    const res = computeWeightedMatchScore({
      imageScore: 0.9,
      descriptionScore: 0.8,
      timeScore: 1.0,
      locationScore: 0.6,
    });
    // 0.36 + 0.24 + 0.15 + 0.09 = 0.84
    expect(res.overallScore).toBeCloseTo(0.84, 4);
    expect(res.appliedWeights).toEqual({
      image: 0.4,
      description: 0.3,
      time: 0.15,
      location: 0.15,
    });
  });

  it("dynamically reweights available signals when imageScore is unavailable (null)", () => {
    const res = computeWeightedMatchScore({
      imageScore: null,
      descriptionScore: 0.6,
      timeScore: 1.0,
      locationScore: 0.8,
    });
    // Available weights sum: 0.30 + 0.15 + 0.15 = 0.60
    // Normalized: D=0.50, T=0.25, L=0.25
    // 0.6*0.50 + 1.0*0.25 + 0.8*0.25 = 0.30 + 0.25 + 0.20 = 0.75
    expect(res.overallScore).toBeCloseTo(0.75, 4);
    expect(res.normalizedSignals.imageScore).toBeNull();
    expect(res.appliedWeights.description).toBeCloseTo(0.5, 4);
    expect(res.appliedWeights.time).toBeCloseTo(0.25, 4);
    expect(res.appliedWeights.location).toBeCloseTo(0.25, 4);
  });

  it("clamps out-of-range inputs cleanly into [0, 1]", () => {
    const res = computeWeightedMatchScore({
      imageScore: 1.5,
      descriptionScore: -0.4,
      timeScore: 0.5,
      locationScore: 0.5,
    });
    expect(res.normalizedSignals.imageScore).toBe(1);
    expect(res.normalizedSignals.descriptionScore).toBe(0);
    expect(res.overallScore).toBeCloseTo(0.55, 4);
  });

  it("computes cosine similarity normalized in [0, 1]", () => {
    expect(cosineSimilarityNormalized([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarityNormalized([1, 0], [0, 1])).toBeCloseTo(0, 5);
    expect(cosineSimilarityNormalized([1, 0], [-1, 0])).toBe(0);
    expect(cosineSimilarityNormalized(null, [1, 0])).toBeNull();
  });

  it("penalizes found items dated far before lost date", () => {
    const valid = computeTimeCompatibility("2026-10-01", "2026-10-02");
    const impossible = computeTimeCompatibility("2026-10-15", "2026-10-01");
    expect(valid).not.toBeNull();
    expect(impossible).not.toBeNull();
    expect((valid as number) > (impossible as number)).toBe(true);
  });

  it("marks aiProviderStatus honestly when live AI embeddings are unavailable", () => {
    const lost = makeItem({ report_type: "lost" });
    const found = makeItem({
      id: "00000000-0000-0000-0000-000000000002",
      reporter_id: "00000000-0000-0000-0000-000000000020",
      report_type: "found",
      event_date: "2026-10-02",
    });

    const evalRes = evaluateCandidateMatch({
      lostItem: lost,
      foundItem: found,
      imageEmbeddingScore: null,
      textEmbeddingScore: null,
      aiEmbeddingsActive: false,
    });

    expect(evalRes.imageScore).toBeNull();
    expect(evalRes.aiProviderStatus).toBe("unavailable_metadata_fallback");
    expect(evalRes.explanation).toContain("ownership verification is required");
  });
});
