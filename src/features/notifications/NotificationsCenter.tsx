"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Mail } from "lucide-react";
import type { NotificationRecord } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { formatRelativeDate } from "@/utils/cn";

export function NotificationsCenter({
  initialNotifications,
  emailConfigured,
}: {
  initialNotifications: NotificationRecord[];
  emailConfigured: boolean;
}) {
  const [items, setItems] =
    useState<NotificationRecord[]>(initialNotifications);
  const [filterUnread, setFilterUnread] = useState(false);

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  }

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mark_all: true }),
    });
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  const displayed = filterUnread ? items.filter((n) => !n.is_read) : items;

  return (
    <div className="space-y-6">
      {!emailConfigured && (
        <Alert
          variant="info"
          title="Email Provider Setup Guide (EMAIL_PROVIDER_API_KEY missing)"
        >
          In-app notifications are fully active. To enable automated email
          alerts, add a Resend API key to <code>EMAIL_PROVIDER_API_KEY</code> in
          your environment variables. FindIt AI never claims emails were sent
          when this key is absent.
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={!filterUnread ? "default" : "outline"}
            onClick={() => setFilterUnread(false)}
          >
            All ({items.length})
          </Button>
          <Button
            size="sm"
            variant={filterUnread ? "default" : "outline"}
            onClick={() => setFilterUnread(true)}
          >
            Unread ({items.filter((n) => !n.is_read).length})
          </Button>
        </div>

        <Button
          size="sm"
          variant="secondary"
          onClick={markAllRead}
          disabled={items.every((n) => n.is_read)}
        >
          <CheckCheck className="h-4 w-4" />
          Mark All Read
        </Button>
      </div>

      {displayed.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-400">
            No notifications to display.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {displayed.map((n) => (
            <Card
              key={n.id}
              className={
                n.is_read
                  ? "opacity-80"
                  : "border-cyan-500/40 bg-slate-900/90"
              }
            >
              <CardContent className="flex flex-wrap items-start justify-between gap-4 p-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell className="h-4 w-4 text-cyan-400" />
                    <span className="font-semibold text-white">{n.title}</span>
                    {!n.is_read && <Badge variant="default">New</Badge>}
                    <Badge variant="secondary">{n.type}</Badge>
                  </div>
                  <p className="text-sm text-slate-300">{n.message}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                    <span>{formatRelativeDate(n.created_at)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {n.email_sent
                        ? "Email delivered to provider"
                        : n.email_status || "In-app only"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {n.action_url && (
                    <Button size="sm" variant="outline" asChild>
                      <Link href={n.action_url}>Open</Link>
                    </Button>
                  )}
                  {!n.is_read && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markRead(n.id)}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
