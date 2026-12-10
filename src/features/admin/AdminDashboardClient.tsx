"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  ShieldAlert,
  Users,
} from "lucide-react";
import type {
  AdminReview,
  AuditLog,
  Item,
  MatchRecord,
  Profile,
  RecoveryCase,
  VerificationChallenge,
} from "@/types/database";
import { Button } from "@/components/ui/button";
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

interface AdminDashboardClientProps {
  users: Profile[];
  items: Item[];
  matches: MatchRecord[];
  challenges: VerificationChallenge[];
  cases: RecoveryCase[];
  reviews: AdminReview[];
  auditLogs: AuditLog[];
}

export function AdminDashboardClient({
  users,
  items,
  matches,
  challenges,
  cases,
  reviews,
  auditLogs,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "reviews" | "reports" | "matches" | "users" | "audit"
  >("reviews");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const lostCount = items.filter((i) => i.report_type === "lost").length;
  const foundCount = items.filter((i) => i.report_type === "found").length;
  const recoveredCount = cases.filter(
    (c) => c.status === "Successfully Recovered"
  ).length;
  const disputedCount = cases.filter((c) => c.status === "Disputed").length;

  async function adminAction(payload: {
    action: string;
    target_id: string;
    status?: string;
    note?: string;
    value?: boolean | string;
  }) {
    setBusyId(payload.target_id);
    setFeedback(null);
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setFeedback(data.error || "Admin action failed.");
      return;
    }

    setFeedback(`Admin action "${payload.action}" completed and logged.`);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {/* Top KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStat label="Total Users" value={users.length} />
        <AdminStat
          label="Reports (Lost / Found)"
          value={`${lostCount} / ${foundCount}`}
        />
        <AdminStat
          label="Matches / Verifications"
          value={`${matches.length} / ${challenges.length}`}
        />
        <AdminStat
          label="Recovered / Disputed"
          value={`${recoveredCount} / ${disputedCount}`}
        />
      </div>

      {feedback && <Alert variant="info">{feedback}</Alert>}

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["reviews", `Supervision Queue (${reviews.length})`],
            ["reports", `Report Moderation (${items.length})`],
            ["matches", `Manual Match Review (${matches.length})`],
            ["users", `User Management (${users.length})`],
            ["audit", `Audit Logs (${auditLogs.length})`],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={tab === key ? "default" : "outline"}
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "reviews" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-400" />
              Admin Supervision &amp; Escalations
            </CardTitle>
            <CardDescription>
              Suspicious reports, locked verification attempts, and disputed
              recovery cases.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                No open supervision escalations.
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          rev.severity === "high" || rev.severity === "critical"
                            ? "destructive"
                            : "warning"
                        }
                      >
                        {rev.severity}
                      </Badge>
                      <span className="font-semibold text-white">
                        {rev.target_type} • {rev.flagged_by}
                      </span>
                      <Badge variant="secondary">{rev.status}</Badge>
                    </div>
                    <p className="text-slate-300">{rev.reason}</p>
                    <p className="text-slate-500">
                      {formatRelativeDate(rev.created_at)}
                    </p>
                  </div>
                  {rev.status === "open" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === rev.id}
                        onClick={() =>
                          adminAction({
                            action: "resolve_review",
                            target_id: rev.id,
                            status: "resolved",
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === rev.id}
                        onClick={() =>
                          adminAction({
                            action: "resolve_review",
                            target_id: rev.id,
                            status: "dismissed",
                          })
                        }
                      >
                        Dismiss
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "reports" && (
        <Card>
          <CardHeader>
            <CardTitle>Report Moderation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        item.report_type === "lost" ? "default" : "violet"
                      }
                    >
                      {item.report_type}
                    </Badge>
                    <span className="font-semibold text-white">
                      {item.title}
                    </span>
                    {item.is_flagged && (
                      <Badge variant="destructive">Flagged</Badge>
                    )}
                  </div>
                  <p className="text-slate-400">
                    {item.approximate_location} • Status: {item.status}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={item.is_flagged ? "outline" : "destructive"}
                  disabled={busyId === item.id}
                  onClick={() =>
                    adminAction({
                      action: "toggle_flag_item",
                      target_id: item.id,
                      value: !item.is_flagged,
                    })
                  }
                >
                  <Flag className="h-3.5 w-3.5" />
                  {item.is_flagged ? "Unflag Report" : "Flag Report"}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "matches" && (
        <Card>
          <CardHeader>
            <CardTitle>Manual Match Review</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {matches.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">
                      {Math.round(Number(m.overall_score) * 100)}%
                    </Badge>
                    <Badge variant="secondary">{m.status}</Badge>
                    <span className="font-mono text-slate-400">
                      {m.id.slice(0, 8)}
                    </span>
                  </div>
                  <p className="text-slate-300">{m.explanation}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === m.id}
                    onClick={() =>
                      adminAction({
                        action: "override_match",
                        target_id: m.id,
                        status: "rejected",
                      })
                    }
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Mark Rejected
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "users" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-cyan-400" />
              User Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">
                      {u.full_name || "Unnamed"}
                    </span>
                    <Badge variant="violet">{u.role}</Badge>
                    {u.is_suspended && (
                      <Badge variant="destructive">Suspended</Badge>
                    )}
                  </div>
                  <p className="text-slate-400">{u.email}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={u.is_suspended ? "outline" : "destructive"}
                    disabled={busyId === u.id}
                    onClick={() =>
                      adminAction({
                        action: "toggle_suspend_user",
                        target_id: u.id,
                        value: !u.is_suspended,
                      })
                    }
                  >
                    {u.is_suspended ? "Unsuspend" : "Suspend"}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "audit" && (
        <Card>
          <CardHeader>
            <CardTitle>Security Audit Logs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-mono text-cyan-300">{log.action}</span>{" "}
                  <span className="text-slate-400">
                    ({log.resource_type} • {log.actor_role})
                  </span>
                </div>
                <span className="text-slate-500">
                  {formatRelativeDate(log.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AdminStat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription className="text-xs">{label}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-white">{value}</div>
      </CardContent>
    </Card>
  );
}
