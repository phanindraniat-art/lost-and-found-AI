"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  RECOVERY_STATUSES,
  SAFE_HANDOVER_SUGGESTIONS,
  STATUS_BADGE_STYLES,
} from "@/lib/constants";
import type {
  CaseMessage,
  RecoveryCase,
  VerificationAttempt,
  VerificationChallenge,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatRelativeDate } from "@/utils/cn";

interface RecoveryCenterClientProps {
  userId: string;
  cases: RecoveryCase[];
  challenges: VerificationChallenge[];
  attempts: VerificationAttempt[];
  messages: CaseMessage[];
}

export function RecoveryCenterClient({
  userId,
  cases,
  challenges,
  attempts,
  messages,
}: RecoveryCenterClientProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Answers state keyed by challengeId -> question index
  const [answersMap, setAnswersMap] = useState<
    Record<string, Record<string, string>>
  >({});

  // Handover state keyed by caseId
  const [handoverLocation, setHandoverLocation] = useState<
    Record<string, string>
  >({});
  const [handoverDate, setHandoverDate] = useState<Record<string, string>>({});
  const [handoverNotes, setHandoverNotes] = useState<Record<string, string>>(
    {}
  );

  // Chat state keyed by caseId
  const [chatDraft, setChatDraft] = useState<Record<string, string>>({});

  async function submitChallengeAnswers(challenge: VerificationChallenge) {
    setBusyId(challenge.id);
    setFeedback(null);
    const answers = answersMap[challenge.id] || {};
    const res = await fetch("/api/verification/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challenge_id: challenge.id, answers }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Submission failed." });
      return;
    }

    setFeedback({
      type: "success",
      text: `Verification attempt #${data.attemptNumber} recorded (${data.outcome}). Attempts remaining: ${data.attemptsRemaining}.`,
    });
    router.refresh();
  }

  async function reviewChallenge(
    challengeId: string,
    decision: "approved" | "rejected" | "escalated"
  ) {
    setBusyId(challengeId);
    setFeedback(null);
    const res = await fetch("/api/verification/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challenge_id: challengeId, decision }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Review failed." });
      return;
    }

    setFeedback({
      type: "success",
      text: `Verification decision recorded: ${data.status}.`,
    });
    router.refresh();
  }

  async function scheduleHandover(caseId: string) {
    setBusyId(caseId);
    setFeedback(null);
    const res = await fetch("/api/recovery", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "schedule_handover",
        case_id: caseId,
        handover_location:
          handoverLocation[caseId] || SAFE_HANDOVER_SUGGESTIONS[0],
        handover_scheduled_at:
          handoverDate[caseId] || new Date(Date.now() + 86400000).toISOString(),
        handover_notes: handoverNotes[caseId] || "",
      }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Scheduling failed." });
      return;
    }
    setFeedback({
      type: "success",
      text: "Safe public handover scheduled.",
    });
    router.refresh();
  }

  async function updateCaseAction(
    caseId: string,
    action: "confirm_recovered" | "dispute" | "cancel"
  ) {
    setBusyId(caseId);
    setFeedback(null);
    const res = await fetch("/api/recovery", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, case_id: caseId }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Action failed." });
      return;
    }
    setFeedback({
      type: "success",
      text: `Recovery case status updated to ${data.recoveryCase?.status || "updated"}.`,
    });
    router.refresh();
  }

  async function sendChatMessage(caseId: string) {
    const content = (chatDraft[caseId] || "").trim();
    if (!content) return;
    setBusyId(caseId);
    const res = await fetch("/api/recovery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ case_id: caseId, content }),
    });
    setBusyId(null);
    if (res.ok) {
      setChatDraft((prev) => ({ ...prev, [caseId]: "" }));
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      {/* Official 9-Status Lifecycle Legend */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recovery Lifecycle States</CardTitle>
          <CardDescription>
            Every recovery progresses through strict verified checkpoints. AI
            match scores alone never unlock handover.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {RECOVERY_STATUSES.map((st) => (
            <span
              key={st}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${STATUS_BADGE_STYLES[st]}`}
            >
              {st}
            </span>
          ))}
        </CardContent>
      </Card>

      {feedback && (
        <Alert variant={feedback.type === "error" ? "error" : "success"}>
          {feedback.text}
        </Alert>
      )}

      {cases.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-400">
            No active recovery cases yet. Request ownership verification on a
            candidate match in Find Matches to start a recovery workflow.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {cases.map((rc) => {
            const challenge = challenges.find((ch) => ch.match_id === rc.match_id);
            const caseAttempts = challenge
              ? attempts.filter((a) => a.challenge_id === challenge.id)
              : [];
            const caseMessages = messages.filter(
              (m) => m.recovery_case_id === rc.id
            );
            const isClaimant = challenge?.claimant_id === userId;
            const isOwnerHolder = challenge?.owner_id === userId;

            return (
              <Card key={rc.id} className="border-slate-800">
                <CardHeader className="border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-xl">
                        {rc.lost_item?.title || "Lost Item"} ↔{" "}
                        {rc.found_item?.title || "Found Item"}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Case #{rc.id.slice(0, 8)} • Updated{" "}
                        {formatRelativeDate(rc.updated_at)}
                      </CardDescription>
                    </div>
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_BADGE_STYLES[rc.status]}`}
                    >
                      {rc.status}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="grid gap-6 pt-6 lg:grid-cols-12">
                  {/* Left: Verification & Handover */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* Verification Challenge Box */}
                    {challenge && (
                      <div className="rounded-2xl border border-violet-500/30 bg-slate-950/70 p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-semibold text-white">
                            <Lock className="h-4 w-4 text-violet-400" />
                            Private Ownership Verification
                          </div>
                          <Badge variant="violet">
                            Attempts: {challenge.attempts_used} /{" "}
                            {challenge.max_attempts} ({challenge.status})
                          </Badge>
                        </div>

                        {isClaimant &&
                          (challenge.status === "pending" ||
                            challenge.status === "submitted") &&
                          challenge.attempts_used < challenge.max_attempts && (
                            <div className="space-y-3">
                              {(challenge.prompt_questions || []).map(
                                (question, idx) => (
                                  <div key={idx} className="space-y-1.5">
                                    <Label className="text-xs text-slate-300">
                                      {idx + 1}. {question}
                                    </Label>
                                    <Textarea
                                      rows={2}
                                      placeholder="Provide accurate private details..."
                                      value={
                                        answersMap[challenge.id]?.[
                                          `q${idx + 1}`
                                        ] || ""
                                      }
                                      onChange={(e) =>
                                        setAnswersMap((prev) => ({
                                          ...prev,
                                          [challenge.id]: {
                                            ...(prev[challenge.id] || {}),
                                            [`q${idx + 1}`]: e.target.value,
                                          },
                                        }))
                                      }
                                    />
                                  </div>
                                )
                              )}
                              <Button
                                size="sm"
                                disabled={busyId === challenge.id}
                                onClick={() => submitChallengeAnswers(challenge)}
                              >
                                <ShieldCheck className="h-4 w-4" />
                                Submit Private Verification Answers
                              </Button>
                            </div>
                          )}

                        {challenge.status === "locked" && (
                          <Alert variant="error">
                            Maximum verification attempts reached. This case has
                            been escalated for administrator review.
                          </Alert>
                        )}

                        {/* Attempt history & Finder Review controls */}
                        {caseAttempts.length > 0 && (
                          <div className="space-y-2 border-t border-slate-800 pt-3">
                            <p className="text-xs font-semibold text-slate-300">
                              Submitted Verification Attempts
                            </p>
                            {caseAttempts.map((att) => (
                              <div
                                key={att.id}
                                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs space-y-1"
                              >
                                <div className="flex justify-between">
                                  <span className="font-semibold text-slate-200">
                                    Attempt #{att.attempt_number} —{" "}
                                    {att.outcome}
                                  </span>
                                  <span className="text-slate-500">
                                    {formatRelativeDate(att.created_at)}
                                  </span>
                                </div>
                                {isOwnerHolder && (
                                  <div className="text-slate-300 space-y-1 pt-1">
                                    {Object.entries(
                                      att.submitted_answers || {}
                                    ).map(([k, v]) => (
                                      <p key={k}>
                                        <span className="text-slate-500 uppercase">
                                          {k}:
                                        </span>{" "}
                                        {v}
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {isOwnerHolder &&
                          challenge.status !== "approved" &&
                          caseAttempts.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-2">
                              <Button
                                size="sm"
                                disabled={busyId === challenge.id}
                                onClick={() =>
                                  reviewChallenge(challenge.id, "approved")
                                }
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                Approve Ownership
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={busyId === challenge.id}
                                onClick={() =>
                                  reviewChallenge(challenge.id, "rejected")
                                }
                              >
                                <XCircle className="h-4 w-4" />
                                Reject Claim
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === challenge.id}
                                onClick={() =>
                                  reviewChallenge(challenge.id, "escalated")
                                }
                              >
                                <AlertTriangle className="h-4 w-4" />
                                Escalate to Admin
                              </Button>
                            </div>
                          )}
                      </div>
                    )}

                    {/* Safe Handover Scheduling */}
                    {(rc.status === "Verification Approved" ||
                      rc.status === "Handover Scheduled") && (
                      <div className="rounded-2xl border border-cyan-500/30 bg-slate-950/70 p-5 space-y-4">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <CalendarClock className="h-4 w-4 text-cyan-400" />
                          Safe Public Handover Coordination
                        </div>

                        {rc.handover_location && (
                          <Alert variant="info">
                            Scheduled at{" "}
                            <strong>{rc.handover_location}</strong>
                            {rc.handover_scheduled_at &&
                              ` on ${new Date(
                                rc.handover_scheduled_at
                              ).toLocaleString()}`}
                          </Alert>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label className="text-xs">
                              Public Safe Zone Location
                            </Label>
                            <Input
                              placeholder={SAFE_HANDOVER_SUGGESTIONS[0]}
                              value={
                                handoverLocation[rc.id] ??
                                rc.handover_location ??
                                ""
                              }
                              onChange={(e) =>
                                setHandoverLocation((prev) => ({
                                  ...prev,
                                  [rc.id]: e.target.value,
                                }))
                              }
                            />
                            <div className="flex flex-wrap gap-1 pt-1">
                              {SAFE_HANDOVER_SUGGESTIONS.slice(0, 3).map(
                                (zone) => (
                                  <button
                                    key={zone}
                                    type="button"
                                    onClick={() =>
                                      setHandoverLocation((prev) => ({
                                        ...prev,
                                        [rc.id]: zone,
                                      }))
                                    }
                                    className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300 hover:border-cyan-500/40"
                                  >
                                    {zone}
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs">
                              Date &amp; Time
                            </Label>
                            <Input
                              type="datetime-local"
                              value={handoverDate[rc.id] || ""}
                              onChange={(e) =>
                                setHandoverDate((prev) => ({
                                  ...prev,
                                  [rc.id]: e.target.value,
                                }))
                              }
                            />
                            <Input
                              placeholder="Optional notes (e.g., Front reception desk)"
                              value={handoverNotes[rc.id] || ""}
                              onChange={(e) =>
                                setHandoverNotes((prev) => ({
                                  ...prev,
                                  [rc.id]: e.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            disabled={busyId === rc.id}
                            onClick={() => scheduleHandover(rc.id)}
                          >
                            Schedule / Update Handover
                          </Button>
                          <Button
                            size="sm"
                            variant="violet"
                            disabled={busyId === rc.id}
                            onClick={() =>
                              updateCaseAction(rc.id, "confirm_recovered")
                            }
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Confirm Successfully Recovered
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Dispute / Cancel controls */}
                    {rc.status !== "Successfully Recovered" &&
                      rc.status !== "Cancelled" && (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === rc.id}
                            onClick={() => updateCaseAction(rc.id, "dispute")}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                            Raise Dispute
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyId === rc.id}
                            onClick={() => updateCaseAction(rc.id, "cancel")}
                          >
                            Cancel Case
                          </Button>
                        </div>
                      )}
                  </div>

                  {/* Right: Timeline & Case Messages */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <Clock className="h-4 w-4 text-cyan-400" />
                        Recovery Timeline
                      </div>
                      <div className="space-y-3">
                        {(rc.timeline || []).map((entry, idx) => (
                          <div
                            key={idx}
                            className="border-l-2 border-cyan-500/40 pl-3 text-xs space-y-0.5"
                          >
                            <div className="flex justify-between">
                              <span className="font-semibold text-cyan-300">
                                {entry.status}
                              </span>
                              <span className="text-slate-500">
                                {formatRelativeDate(entry.timestamp)}
                              </span>
                            </div>
                            <p className="text-slate-300">{entry.note}</p>
                            <p className="text-[10px] text-slate-500">
                              By {entry.actor}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <MessageSquare className="h-4 w-4 text-violet-400" />
                        Safe Coordination Messages
                      </div>

                      <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                        {caseMessages.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No messages yet. Coordinate handover details safely
                            here without sharing home addresses.
                          </p>
                        ) : (
                          caseMessages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`rounded-xl p-2.5 text-xs ${
                                msg.sender_id === userId
                                  ? "bg-blue-500/15 border border-blue-500/30 ml-6"
                                  : "bg-slate-900 border border-slate-800 mr-6"
                              }`}
                            >
                              <p className="text-slate-200">{msg.content}</p>
                              <span className="text-[10px] text-slate-500">
                                {formatRelativeDate(msg.created_at)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="flex gap-2">
                        <Input
                          placeholder="Write a coordination message..."
                          value={chatDraft[rc.id] || ""}
                          onChange={(e) =>
                            setChatDraft((prev) => ({
                              ...prev,
                              [rc.id]: e.target.value,
                            }))
                          }
                        />
                        <Button
                          size="icon"
                          disabled={busyId === rc.id}
                          onClick={() => sendChatMessage(rc.id)}
                          aria-label="Send message"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
