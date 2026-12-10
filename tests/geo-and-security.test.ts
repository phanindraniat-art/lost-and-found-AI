import { describe, expect, it } from "vitest";
import {
  computeLocationSimilarity,
  haversineDistanceKm,
  obfuscateCoordinates,
} from "@/utils/geo";
import { checkRateLimit } from "@/utils/rate-limit";
import { itemReportSchema, verificationSubmitSchema } from "@/utils/validation";

describe("Geospatial Privacy & Validation", () => {
  it("obfuscates exact coordinates for public display", () => {
    const { approxLat, approxLng } = obfuscateCoordinates(37.774929, -122.419416);
    expect(approxLat).toBe(37.775);
    expect(approxLng).toBe(-122.42);
    expect(obfuscateCoordinates(null, null)).toEqual({
      approxLat: null,
      approxLng: null,
    });
  });

  it("computes accurate Haversine distance and normalized location similarity", () => {
    const dist = haversineDistanceKm(37.7749, -122.4194, 37.775, -122.4195);
    expect(dist).toBeLessThan(0.1);

    const closeSim = computeLocationSimilarity(
      37.775,
      -122.42,
      "Downtown",
      37.775,
      -122.42,
      "Downtown"
    );
    const farSim = computeLocationSimilarity(
      37.775,
      -122.42,
      "San Francisco",
      34.05,
      -118.24,
      "Los Angeles"
    );
    expect(closeSim).toBeCloseTo(1, 3);
    expect((farSim as number) < 0.05).toBe(true);
  });

  it("validates lost/found report payloads strictly with Zod", () => {
    const valid = itemReportSchema.safeParse({
      report_type: "lost",
      title: "Silver MacBook Air",
      category: "Electronics & Devices",
      description: "13-inch silver laptop inside dark navy sleeve",
      event_date: "2026-10-12",
      approximate_location: "Engineering Library",
      private_ownership_clues: "Sticker under trackpad",
      contact_preference: "in_app",
    });
    expect(valid.success).toBe(true);

    const invalid = itemReportSchema.safeParse({
      report_type: "lost",
      title: "AB",
      category: "InvalidCat",
      description: "short",
      event_date: "10-12-2026",
      approximate_location: "",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates verification submission UUIDs and non-empty answers", () => {
    const bad = verificationSubmitSchema.safeParse({
      challenge_id: "not-a-uuid",
      answers: { q1: "" },
    });
    expect(bad.success).toBe(false);
  });

  it("enforces rate limiting per bucket key", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
