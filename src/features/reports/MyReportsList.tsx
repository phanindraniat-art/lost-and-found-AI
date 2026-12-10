"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Radar, Trash2, XCircle } from "lucide-react";
import type { Item } from "@/types/database";
import { STATUS_BADGE_STYLES } from "@/lib/constants";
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

export function MyReportsList({ initialItems }: { initialItems: Item[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function runMatching(itemId: string) {
    setBusyId(itemId);
    setMessage(null);
    const res = await fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ item_id: itemId }),
    });
    const data = await res.json();
    setBusyId(null);

    if (!res.ok) {
      setMessage(data.error || "Failed to run matching agent.");
      return;
    }

    setMessage(
      `Matching Agent evaluated ${data.evaluatedCount} opposite-type report(s) and found ${data.matchesCreated} qualifying candidate match(es).`
    );
    router.refresh();
  }

  async function cancelReport(itemId: string) {
    setBusyId(itemId);
    const res = await fetch(`/api/reports/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Cancelled" }),
    });
    setBusyId(null);
    if (res.ok) {
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, status: "Cancelled" } : i))
      );
    }
  }

  async function deleteReport(itemId: string) {
    setBusyId(itemId);
    const res = await fetch(`/api/reports/${itemId}`, { method: "DELETE" });
    setBusyId(null);
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    }
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-4">
          <p className="text-sm text-slate-400">
            You haven&apos;t submitted any lost or found reports yet.
          </p>
          <div className="flex justify-center gap-3">
            <Button asChild>
              <Link href="/report-lost">Report Lost Item</Link>
            </Button>
            <Button variant="violet" asChild>
              <Link href="/report-found">Report Found Item</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {message && <Alert variant="info">{message}</Alert>}

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <Card key={item.id}>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between">
                <Badge
                  variant={item.report_type === "lost" ? "default" : "violet"}
                >
                  {item.report_type.toUpperCase()}
                </Badge>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE_STYLES[item.status]}`}
                >
                  {item.status}
                </span>
              </div>
              <CardTitle>{item.title}</CardTitle>
              <CardDescription className="line-clamp-2">
                {item.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  {item.approximate_location}
                </span>
                <span>{formatRelativeDate(item.created_at)}</span>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/80">
                <Button
                  size="sm"
                  disabled={busyId === item.id || item.status === "Cancelled"}
                  onClick={() => runMatching(item.id)}
                >
                  <Radar className="h-3.5 w-3.5" />
                  Run AI Match
                </Button>
                {item.status !== "Cancelled" &&
                  item.status !== "Successfully Recovered" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === item.id}
                      onClick={() => cancelReport(item.id)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  )}
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busyId === item.id}
                  onClick={() => deleteReport(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
