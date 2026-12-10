"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ITEM_CATEGORIES, STATUS_BADGE_STYLES } from "@/lib/constants";
import type { Item, MatchRecord } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InteractiveMap } from "@/components/map/InteractiveMap";
import { formatRelativeDate } from "@/utils/cn";

interface MatchesExplorerProps {
  initialMatches: MatchRecord[];
  publicItems: Item[];
  isLoggedIn: boolean;
  aiEmbeddingConfigured: boolean;
}

export function MatchesExplorer({
  initialMatches,
  publicItems,
  isLoggedIn,
  aiEmbeddingConfigured,
}: MatchesExplorerProps) {
  const router = useRouter();
  const [matches] = useState<MatchRecord[]>(initialMatches);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState<"all" | "lost" | "found">("all");
  const [areaFilter, setAreaFilter] = useState("");
  const [busyMatchId, setBusyMatchId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    return publicItems.filter((item) => {
      if (typeFilter !== "all" && item.report_type !== typeFilter) return false;
      if (categoryFilter !== "All" && item.category !== categoryFilter) {
        return false;
      }
      if (
        areaFilter.trim() &&
        !item.approximate_location
          .toLowerCase()
          .includes(areaFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${item.title} ${item.description} ${item.brand || ""} ${item.color || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publicItems, typeFilter, categoryFilter, areaFilter, searchQuery]);

  async function handleRequestVerification(matchId: string) {
    setBusyMatchId(matchId);
    setFeedback(null);
    const res = await fetch("/api/verification/challenge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ match_id: matchId }),
    });
    const data = await res.json();
    setBusyMatchId(null);

    if (!res.ok) {
      setFeedback(data.error || "Unable to initiate verification.");
      return;
    }

    router.push("/recovery");
    router.refresh();
  }

  return (
    <div className="space-y-10">
      <Alert
        variant={aiEmbeddingConfigured ? "info" : "warning"}
        title={
          aiEmbeddingConfigured
            ? "AI Matching Engine Active (CLIP + Semantic pgvector)"
            : "AI Embedding Keys Not Configured — Honest Metadata Mode"
        }
      >
        {aiEmbeddingConfigured
          ? "Candidate scores use normalized CLIP visual similarity (40%), semantic text similarity (30%), time compatibility (15%), and location proximity (15%). Missing signals are dynamically reweighted."
          : "AI_EMBEDDING_API_KEY is missing, so CLIP image recognition is unavailable. Image weight (40%) is dynamically reweighted across lexical description, timeframe, and location signals. High scores are candidates only and never prove ownership."}
      </Alert>

      {feedback && <Alert variant="error">{feedback}</Alert>}

      {/* Candidate AI Matches for Logged-in User */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-cyan-400" />
          <h2 className="text-xl font-bold text-white">
            Your Candidate AI Matches
          </h2>
        </div>

        {!isLoggedIn ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-400">
              Sign in to view personalized AI matches for your lost and found
              reports and initiate private ownership verification.
            </CardContent>
          </Card>
        ) : matches.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-400">
              No candidate matches detected yet for your reports. You can trigger
              on-demand matching from My Reports.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {matches.map((match) => (
              <Card key={match.id} className="border-cyan-500/20">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="default" className="text-xs px-3 py-1">
                      <Radar className="h-3.5 w-3.5" />
                      {Math.round(Number(match.overall_score) * 100)}% Candidate
                      Match
                    </Badge>
                    <Badge variant="secondary">{match.ai_provider_status}</Badge>
                  </div>
                  <CardTitle className="text-lg">
                    {match.lost_item?.title || "Lost Item"} ↔{" "}
                    {match.found_item?.title || "Found Item"}
                  </CardTitle>
                  <CardDescription>{match.explanation}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <ScorePill
                      label="Image (I)"
                      score={match.image_score}
                      weight={match.applied_weights?.image}
                    />
                    <ScorePill
                      label="Description (D)"
                      score={match.description_score}
                      weight={match.applied_weights?.description}
                    />
                    <ScorePill
                      label="Time (T)"
                      score={match.time_score}
                      weight={match.applied_weights?.time}
                    />
                    <ScorePill
                      label="Location (L)"
                      score={match.location_score}
                      weight={match.applied_weights?.location}
                    />
                  </div>

                  {Array.isArray(match.matching_characteristics) &&
                    match.matching_characteristics.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {match.matching_characteristics.map((trait) => (
                          <span
                            key={trait}
                            className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-300"
                          >
                            {trait}
                          </span>
                        ))}
                      </div>
                    )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                    <span className="text-xs text-slate-400">
                      Verification Status:{" "}
                      <strong className="text-slate-200">{match.status}</strong>
                    </span>
                    <Button
                      size="sm"
                      disabled={busyMatchId === match.id}
                      onClick={() => handleRequestVerification(match.id)}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {busyMatchId === match.id
                        ? "Starting..."
                        : match.status === "pending"
                          ? "Request Ownership Verification"
                          : "Open in Recovery Center"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Interactive Map & Public Search */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">
              Interactive Location Map &amp; Public Reports
            </h2>
            <p className="text-xs text-slate-400">
              Search by keyword, category, type, or area. Map pins show
              approximate zones only.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <Input
              className="pl-9"
              placeholder="Search title, brand, color..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | "lost" | "found")
            }
          >
            <option value="all">All Types (Lost &amp; Found)</option>
            <option value="lost">Lost Only</option>
            <option value="found">Found Only</option>
          </Select>
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="All">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Input
            placeholder="Filter by area / campus..."
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
          />
        </div>

        <InteractiveMap items={filteredItems} heightClass="h-[380px]" />

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 pt-2">
          {filteredItems.map((item) => (
            <Card key={item.id}>
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between">
                  <Badge
                    variant={item.report_type === "lost" ? "default" : "violet"}
                  >
                    {item.report_type.toUpperCase()}
                  </Badge>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_STYLES[item.status]}`}
                  >
                    {item.status}
                  </span>
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
                <CardDescription className="line-clamp-2 text-xs">
                  {item.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs text-slate-400">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>{item.approximate_location}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>
                    {item.category}
                    {item.color ? ` • ${item.color}` : ""}
                  </span>
                  <span>{formatRelativeDate(item.created_at)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function ScorePill({
  label,
  score,
  weight,
}: {
  label: string;
  score: number | null;
  weight?: number;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono text-sm font-bold text-white">
        {score === null ? "N/A" : `${Math.round(Number(score) * 100)}%`}
      </div>
      <div className="text-[10px] text-slate-500">
        {weight ? `wt ${Math.round(weight * 100)}%` : "reweighted"}
      </div>
    </div>
  );
}
