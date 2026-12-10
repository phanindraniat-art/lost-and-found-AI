import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Eye,
  HelpCircle,
  Lock,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getIntegrationStatus } from "@/lib/env";
import { STATUS_BADGE_STYLES } from "@/lib/constants";
import type { Item } from "@/types/database";
import { formatRelativeDate } from "@/utils/cn";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const integrations = getIntegrationStatus();
  const supabase = await createServerSupabaseClient();

  let lostCount = 0;
  let foundCount = 0;
  let recoveredCount = 0;
  let activeMatchesCount = 0;
  let recentItems: Item[] = [];

  if (supabase) {
    const [lostRes, foundRes, recoveredRes, matchesRes, itemsRes] =
      await Promise.all([
        supabase
          .from("items")
          .select("id", { count: "exact", head: true })
          .eq("report_type", "lost")
          .eq("is_public", true)
          .eq("is_flagged", false),
        supabase
          .from("items")
          .select("id", { count: "exact", head: true })
          .eq("report_type", "found")
          .eq("is_public", true)
          .eq("is_flagged", false),
        supabase
          .from("items")
          .select("id", { count: "exact", head: true })
          .eq("status", "Successfully Recovered"),
        supabase
          .from("matches")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("items")
          .select("*")
          .eq("is_public", true)
          .eq("is_flagged", false)
          .order("created_at", { ascending: false })
          .limit(6),
      ]);

    lostCount = lostRes.count ?? 0;
    foundCount = foundRes.count ?? 0;
    recoveredCount = recoveredRes.count ?? 0;
    activeMatchesCount = matchesRes.count ?? 0;
    recentItems = (itemsRes.data as Item[]) ?? [];
  }

  return (
    <div className="space-y-24 pb-16">
      {/* HERO */}
      <section className="relative overflow-hidden pt-16 pb-10 sm:pt-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <Badge variant="violet" className="px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Multi-Agent AI Lost &amp; Found Architecture
              </Badge>

              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.08]">
                Lost Something?{" "}
                <span className="gradient-text">Let AI Help You Find It.</span>
              </h1>

              <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                FindIt AI pairs CLIP visual embeddings, semantic text search via
                pgvector, temporal alignment, and privacy-preserving geospatial
                zones to surface high-confidence matches—protected by private
                ownership verification before any handover.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button size="lg" asChild>
                  <Link href="/report-lost">
                    Report Lost Item
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="violet" asChild>
                  <Link href="/report-found">Report Found Item</Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/matches">Explore Matches &amp; Map</Link>
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                <StatPill
                  label="Lost Reports"
                  value={integrations.supabaseConfigured ? String(lostCount) : "—"}
                />
                <StatPill
                  label="Found Reports"
                  value={integrations.supabaseConfigured ? String(foundCount) : "—"}
                />
                <StatPill
                  label="AI Matches"
                  value={
                    integrations.supabaseConfigured
                      ? String(activeMatchesCount)
                      : "—"
                  }
                />
                <StatPill
                  label="Recovered"
                  value={
                    integrations.supabaseConfigured ? String(recoveredCount) : "—"
                  }
                />
              </div>
              {!integrations.supabaseConfigured && (
                <p className="text-xs text-slate-500">
                  Live database metrics appear automatically once Supabase
                  environment variables are connected.
                </p>
              )}
            </div>

            {/* AI Matching Visual */}
            <div className="lg:col-span-5">
              <div className="glass-card p-6 space-y-5 relative overflow-hidden border-cyan-500/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Radar className="h-4 w-4 text-cyan-400" />
                    AI Matching Engine Pipeline
                  </div>
                  <Badge
                    variant={
                      integrations.aiEmbeddingConfigured ? "success" : "warning"
                    }
                  >
                    {integrations.aiEmbeddingConfigured
                      ? "CLIP + Semantic Live"
                      : "Embeddings Unconfigured"}
                  </Badge>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 font-mono text-xs text-cyan-300">
                  S = 0.40(I) + 0.30(D) + 0.15(T) + 0.15(L)
                </div>

                <div className="space-y-3">
                  <SignalBar
                    label="Visual CLIP Similarity (I)"
                    weight="40%"
                    color="bg-cyan-400"
                    width="w-[82%]"
                  />
                  <SignalBar
                    label="Semantic Description (D)"
                    weight="30%"
                    color="bg-blue-500"
                    width="w-[74%]"
                  />
                  <SignalBar
                    label="Temporal Alignment (T)"
                    weight="15%"
                    color="bg-violet-500"
                    width="w-[90%]"
                  />
                  <SignalBar
                    label="Geospatial Proximity (L)"
                    weight="15%"
                    color="bg-indigo-400"
                    width="w-[68%]"
                  />
                </div>

                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                  <span>
                    Candidate scores never auto-approve ownership. Missing
                    signals are dynamically reweighted rather than assumed
                    perfect.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            How FindIt AI Works
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-400">
            Seven specialized backend agents coordinate every report from intake
            to safe public handover.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <StepCard
            step="01"
            icon={<Eye className="h-5 w-5 text-cyan-400" />}
            title="Report & Isolate Clues"
            body="Submit photos, approximate zone, and optional private ownership clues. Private clues are isolated via Row Level Security and never published."
          />
          <StepCard
            step="02"
            icon={<Cpu className="h-5 w-5 text-blue-400" />}
            title="Vision & Vector Indexing"
            body="When AI credentials are configured, the Vision Agent computes 512-dim CLIP image vectors and 1536-dim semantic embeddings in pgvector."
          />
          <StepCard
            step="03"
            icon={<Bot className="h-5 w-5 text-violet-400" />}
            title="Weighted AI Matching"
            body="The Matching Agent evaluates opposite-type items across image, description, time, and distance—reweighting missing signals fairly."
          />
          <StepCard
            step="04"
            icon={<Lock className="h-5 w-5 text-emerald-400" />}
            title="Verify & Safe Return"
            body="The Verification Agent issues private clue challenges with attempt limits. Approved matches unlock safe public handover scheduling."
          />
        </div>
      </section>

      {/* RECENT PUBLIC LISTINGS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Recent Public Listings
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Privacy-safe summaries from the live database. Exact addresses and
              private ownership clues are never exposed.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/matches">View All &amp; Map</Link>
          </Button>
        </div>

        {recentItems.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-slate-400">
              {integrations.supabaseConfigured
                ? "No public lost or found reports have been submitted yet. Be the first to report an item."
                : "Connect Supabase to display live public lost and found reports."}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <Card
                key={item.id}
                className="hover:border-cyan-500/40 transition-colors flex flex-col justify-between"
              >
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        item.report_type === "lost" ? "default" : "violet"
                      }
                    >
                      {item.report_type.toUpperCase()}
                    </Badge>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE_STYLES[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <CardTitle className="line-clamp-1">{item.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {item.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    <span className="truncate">{item.approximate_location}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500 pt-1">
                    <span>{item.category}</span>
                    <span>{formatRelativeDate(item.created_at)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-cyan-400" />
          <h2 className="text-2xl font-bold text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <FaqItem
            q="Does a high AI match score automatically grant item ownership?"
            a="No. A high AI score only identifies a candidate match. Claimants must complete private ownership verification, and the finder or an administrator must approve before handover."
          />
          <FaqItem
            q="Are my private ownership clues or exact home address shown publicly?"
            a="Never. Private clues and exact coordinates are stored in a strictly protected table (item_private_details) with Row Level Security and are never returned in public listings."
          />
          <FaqItem
            q="What happens if AI embedding API keys are not configured?"
            a="FindIt AI honestly reports that live CLIP/semantic embeddings are unavailable, removes the missing image signal weight, and dynamically reweights the remaining available signals."
          />
          <FaqItem
            q="How are suspicious claims or disputes handled?"
            a="Verification challenges enforce a 3-attempt limit. Exceeding attempts or opening a dispute automatically escalates the case to the Admin Supervision queue."
          />
        </div>
      </section>
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5">
      <div className="text-xl font-bold text-white">{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  );
}

function SignalBar({
  label,
  weight,
  color,
  width,
}: {
  label: string;
  weight: string;
  color: string;
  width: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-slate-400">{weight}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full ${color} ${width}`} />
      </div>
    </div>
  );
}

function StepCard({
  step,
  icon,
  title,
  body,
}: {
  step: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 border border-slate-700/60">
            {icon}
          </div>
          <span className="font-mono text-xs text-slate-500">{step}</span>
        </div>
        <CardTitle className="pt-2">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-slate-400 leading-relaxed">{body}</p>
      </CardContent>
    </Card>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-1" />
          <span>{q}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-slate-400 leading-relaxed">{a}</p>
      </CardContent>
    </Card>
  );
}
