import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/services/audit";
import { runNotificationAgent } from "@/services/agents/notificationAgent";
import { runAdminSupervisionAgent } from "@/services/agents/adminSupervisionAgent";
import { clamp01 } from "@/utils/cn";

/**
 * Verification Agent:
 * - Creates private ownership verification challenges without revealing reporter clues.
 * - Evaluates claimant answers server-side against private clues & item traits.
 * - Enforces strict attempt limits (max 3 attempts) and escalates uncertain cases to admins.
 */
export async function createVerificationChallenge(params: {
  matchId: string;
  requesterId: string;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { error: "Database service unavailable." };

  const { data: match } = await admin
    .from("matches")
    .select(
      `
      *,
      lost_item:items!matches_lost_item_id_fkey(*),
      found_item:items!matches_found_item_id_fkey(*)
    `
    )
    .eq("id", params.matchId)
    .maybeSingle();

  if (!match || !match.lost_item || !match.found_item) {
    return { error: "Match record not found." };
  }

  const lostItem = match.lost_item;
  const foundItem = match.found_item;

  if (
    params.requesterId !== lostItem.reporter_id &&
    params.requesterId !== foundItem.reporter_id
  ) {
    return { error: "Unauthorized to initiate verification for this match." };
  }

  // Check existing challenge
  const { data: existing } = await admin
    .from("verification_challenges")
    .select("*")
    .eq("match_id", match.id)
    .maybeSingle();

  if (existing) {
    return { challenge: existing };
  }

  const promptQuestions = [
    "Describe a unique internal detail, sticker, engraving, serial suffix, or contents inside the item that was NOT shared publicly.",
    "Specify the exact location or landmark where the item was last seen or dropped.",
    "Mention any secondary accessory, case, keychain, or subtle damage present on the item.",
  ];

  // Owner is the lost item reporter; claimant initiates or responds depending on role.
  // In FindIt AI, the lost-item reporter proves ownership of the found item, or claimant answers challenge against finder/owner private clues.
  const ownerId = foundItem.reporter_id;
  const claimantId = lostItem.reporter_id;

  const { data: challenge, error } = await admin
    .from("verification_challenges")
    .insert({
      match_id: match.id,
      item_id: foundItem.id,
      owner_id: ownerId,
      claimant_id: claimantId,
      prompt_questions: promptQuestions,
      max_attempts: 3,
      attempts_used: 0,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !challenge) {
    return { error: error?.message || "Failed to create verification challenge." };
  }

  await admin
    .from("matches")
    .update({ status: "verification_requested" })
    .eq("id", match.id);

  await admin
    .from("items")
    .update({ status: "Verification Pending" })
    .in("id", [lostItem.id, foundItem.id]);

  // Ensure a recovery case exists
  await admin.from("recovery_cases").upsert(
    {
      match_id: match.id,
      lost_item_id: lostItem.id,
      found_item_id: foundItem.id,
      owner_id: lostItem.reporter_id,
      finder_id: foundItem.reporter_id,
      status: "Verification Pending",
      timeline: [
        {
          status: "Verification Pending",
          timestamp: new Date().toISOString(),
          actor: "Verification Agent",
          note: "Private ownership verification challenge initiated.",
        },
      ],
    },
    { onConflict: "match_id" }
  );

  await runNotificationAgent({
    userId: claimantId,
    type: "verification_requested",
    title: "Ownership Verification Required",
    message: `A potential match for "${lostItem.title}" requires private ownership verification before any handover can be scheduled.`,
    relatedMatchId: match.id,
    relatedItemId: lostItem.id,
    actionUrl: "/recovery",
  });

  await recordAuditLog({
    actorId: params.requesterId,
    actorRole: "user",
    action: "verification_challenge_created",
    resourceType: "verification_challenge",
    resourceId: challenge.id,
    details: { match_id: match.id },
  });

  return { challenge };
}

function scoreClueSimilarity(submittedText: string, referenceText: string): number {
  const clean = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
  const a = clean(submittedText);
  const b = clean(referenceText);
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const w of b) {
    if (a.has(w)) overlap += 1;
  }
  return clamp01(overlap / Math.max(1, Math.min(a.size, b.size)));
}

export async function submitVerificationAttempt(params: {
  challengeId: string;
  claimantId: string;
  answers: Record<string, string>;
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { error: "Database service unavailable." };

  const { data: challenge } = await admin
    .from("verification_challenges")
    .select("*")
    .eq("id", params.challengeId)
    .maybeSingle();

  if (!challenge) return { error: "Verification challenge not found." };
  if (challenge.claimant_id !== params.claimantId) {
    return { error: "Only the designated claimant can submit verification answers." };
  }
  if (challenge.status === "locked" || challenge.attempts_used >= challenge.max_attempts) {
    return {
      error:
        "Maximum verification attempts reached. This case is locked and escalated for administrator review.",
    };
  }
  if (challenge.status === "approved") {
    return { error: "This verification challenge is already approved." };
  }

  // Fetch private clues server-side ONLY (never returned in API response)
  const { data: privateDetails } = await admin
    .from("item_private_details")
    .select("private_ownership_clues, exact_location")
    .eq("item_id", challenge.item_id)
    .maybeSingle();

  const referenceCorpus = [
    privateDetails?.private_ownership_clues || "",
    privateDetails?.exact_location || "",
  ]
    .filter(Boolean)
    .join(" ");

  const submittedCorpus = Object.values(params.answers).join(" ");
  const hasReference = referenceCorpus.trim().length > 0;
  const similarity = hasReference
    ? scoreClueSimilarity(submittedCorpus, referenceCorpus)
    : null;

  const attemptNumber = challenge.attempts_used + 1;
  let outcome: "passed_review" | "needs_admin" | "mismatch" | "locked" = "needs_admin";
  let nextStatus: string = "submitted";

  if (!hasReference) {
    // Finder did not supply private reference clues -> owner/admin manual review required
    outcome = "needs_admin";
    nextStatus = "submitted";
  } else if ((similarity ?? 0) >= 0.55) {
    outcome = "passed_review";
    nextStatus = "submitted"; // Never auto-approve handover without human/finder confirmation!
  } else if (attemptNumber >= challenge.max_attempts) {
    outcome = "locked";
    nextStatus = "locked";
  } else {
    outcome = "mismatch";
    nextStatus = "pending";
  }

  await admin.from("verification_attempts").insert({
    challenge_id: challenge.id,
    claimant_id: params.claimantId,
    attempt_number: attemptNumber,
    submitted_answers: params.answers,
    similarity_assessment: similarity,
    outcome,
    evaluator_notes:
      outcome === "passed_review"
        ? "Strong alignment with private clues; awaiting final reporter/admin sign-off."
        : outcome === "needs_admin"
          ? "Manual review required before approval."
          : outcome === "locked"
            ? "Attempt limit exceeded; escalated for admin review."
            : "Insufficient match with private reference details.",
  });

  await admin
    .from("verification_challenges")
    .update({
      attempts_used: attemptNumber,
      status: nextStatus,
    })
    .eq("id", challenge.id);

  if (outcome === "locked" || outcome === "needs_admin") {
    await runAdminSupervisionAgent({
      targetType: "verification",
      targetId: challenge.id,
      reason:
        outcome === "locked"
          ? "Verification challenge locked after 3 failed attempts."
          : "Verification requires manual administrator or finder review.",
      severity: outcome === "locked" ? "high" : "medium",
    });
  }

  await runNotificationAgent({
    userId: challenge.owner_id,
    type: "verification_updated",
    title: "Verification Attempt Submitted",
    message:
      "A claimant submitted private ownership verification answers. Review the submission in the Recovery Center.",
    relatedMatchId: challenge.match_id,
    actionUrl: "/recovery",
  });

  await recordAuditLog({
    actorId: params.claimantId,
    actorRole: "user",
    action: "verification_attempt_submitted",
    resourceType: "verification_challenge",
    resourceId: challenge.id,
    details: { attempt_number: attemptNumber, outcome },
  });

  return {
    attemptNumber,
    attemptsRemaining: Math.max(0, challenge.max_attempts - attemptNumber),
    outcome,
    challengeStatus: nextStatus,
  };
}
