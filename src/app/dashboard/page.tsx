import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  FileSearch,
  Layers,
  PlusCircle,
  Radar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { STATUS_BADGE_STYLES } from "@/lib/constants";
import type {
  Item,
  MatchRecord,
  NotificationRecord,
  RecoveryCase,
} from "@/types/database";
import { formatRelativeDate } from "@/utils/cn";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await requireAuth("/dashboard");
  const supabase = await createServerSupabaseClient();

  if (!auth.configured || !supabase || !auth.userId) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold text-white">User Dashboard</h1>
        <Alert variant="warning" title="Database Connection Required">
          Connect Supabase in <code>.env.local</code> and sign in to view your
          live reports, AI matches, pending verifications, and recovery updates.
        </Alert>
      </div>
    );
  }

  const [itemsRes, matchesRes, challengesRes, casesRes, notificationsRes] =
    await Promise.all([
      supabase
        .from("items")
        .select("*")
        .eq("reporter_id", auth.userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("matches")
        .select(
          `
          *,
          lost_item:items!matches_lost_item_id_fkey(*),
          found_item:items!matches_found_item_id_fkey(*)
        `
        )
        .order("overall_score", { ascending: false })
        .limit(5),
      supabase
        .from("verification_challenges")
        .select("id, status")
        .or(`owner_id.eq.${auth.userId},claimant_id.eq.${auth.userId}`)
        .in("status", ["pending", "submitted"]),
      supabase
        .from("recovery_cases")
        .select("*")
        .or(`owner_id.eq.${auth.userId},finder_id.eq.${auth.userId}`)
        .order("updated_at", { ascending: false })
        .limit(5),
      supabase
        .from("notifications")
        .select("*")
        .eq("user_id", auth.userId)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  const myItems = (itemsRes.data as Item[]) ?? [];
  const matches = (matchesRes.data as MatchRecord[]) ?? [];
  const pendingVerifications = challengesRes.data ?? [];
  const cases = (casesRes.data as RecoveryCase[]) ?? [];
  const notifications = (notificationsRes.data as NotificationRecord[]) ?? [];

  const lostTotal = myItems.filter((i) => i.report_type === "lost").length;
  const foundTotal = myItems.filter((i) => i.report_type === "found").length;
  const recoveredTotal = myItems.filter(
    (i) => i.status === "Successfully Recovered"
  ).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Welcome back, {auth.profile?.full_name || auth.email}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Live overview of your reports, candidate AI matches, verifications,
            and recovery progress.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/report-lost">
              <PlusCircle className="h-4 w-4" />
              Report Lost
            </Link>
          </Button>
          <Button variant="violet" asChild>
            <Link href="/report-found">
              <PlusCircle className="h-4 w-4" />
              Report Found
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/matches">
              <Radar className="h-4 w-4" />
              Find Matches
            </Link>
          </Button>
        </div>
      </div>

      {/* Real DB Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Lost Reports"
          value={lostTotal}
          icon={<FileSearch className="h-4 w-4 text-sky-400" />}
        />
        <MetricCard
          title="Found Reports"
          value={foundTotal}
          icon={<Layers className="h-4 w-4 text-violet-400" />}
        />
        <MetricCard
          title="Potential Matches"
          value={matches.length}
          icon={<Sparkles className="h-4 w-4 text-cyan-400" />}
        />
        <MetricCard
          title="Pending Verifications"
          value={pendingVerifications.length}
          icon={<ShieldAlert className="h-4 w-4 text-amber-400" />}
        />
        <MetricCard
          title="Recovered Items"
          value={recoveredTotal}
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Matching Results */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Matching Results</CardTitle>
              <CardDescription>
                Weighted candidate matches computed from available signals
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/matches">View All</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {matches.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                No candidate matches yet. Submit a lost or found report to run
                the Matching Agent.
              </p>
            ) : (
              matches.map((match) => (
                <div
                  key={match.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm">
                        {match.lost_item?.title || "Lost Item"} ↔{" "}
                        {match.found_item?.title || "Found Item"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">
                      {match.explanation}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="default">
                      {Math.round(Number(match.overall_score) * 100)}% Match
                    </Badge>
                    <Button size="sm" variant="outline" asChild>
                      <Link href="/recovery">Verify</Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Notifications & Activity */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-cyan-400" />
                <CardTitle>Recent Notifications</CardTitle>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/notifications">All</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {notifications.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-400">
                  No notifications yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-200">
                        {n.title}
                      </span>
                      <span className="text-slate-500">
                        {formatRelativeDate(n.created_at)}
                      </span>
                    </div>
                    <p className="text-slate-400">{n.message}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Recovery Activity</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/recovery">Recovery Center</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {cases.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-400">
                  No active recovery cases yet.
                </p>
              ) : (
                cases.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">
                        Case #{c.id.slice(0, 8)}
                      </p>
                      <p className="text-slate-500">
                        Updated {formatRelativeDate(c.updated_at)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-medium ${STATUS_BADGE_STYLES[c.status]}`}
                    >
                      {c.status}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardDescription className="text-xs font-medium text-slate-400">
          {title}
        </CardDescription>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold text-white">{value}</div>
      </CardContent>
    </Card>
  );
}
