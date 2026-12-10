"use client";

import React, { useState } from "react";
import { Save, User } from "lucide-react";
import type { Profile, UserPreferences } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export function ProfileSettingsClient({
  profile,
  preferences,
}: {
  profile: Profile | null;
  preferences: UserPreferences | null;
}) {
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [emailNotifications, setEmailNotifications] = useState(
    preferences?.email_notifications ?? true
  );
  const [inAppNotifications, setInAppNotifications] = useState(
    preferences?.in_app_notifications ?? true
  );
  const [contactMethod, setContactMethod] = useState<"in_app" | "email" | "both">(
    preferences?.preferred_contact_method ?? "in_app"
  );
  const [radiusKm, setRadiusKm] = useState(
    preferences?.default_search_radius_km ?? 25
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: fullName,
        phone,
        email_notifications: emailNotifications,
        in_app_notifications: inAppNotifications,
        preferred_contact_method: contactMethod,
        default_search_radius_km: Number(radiusKm),
      }),
    });
    setSaving(false);
    setStatus(
      res.ok
        ? "Profile and preferences saved successfully."
        : "Failed to save changes."
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-2xl">
      {status && <Alert variant="info">{status}</Alert>}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-cyan-400" />
              <CardTitle>Account Profile</CardTitle>
            </div>
            <Badge variant="violet">Role: {profile?.role || "user"}</Badge>
          </div>
          <CardDescription>{profile?.email}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone (Private, optional)</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555 0199"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notification &amp; Matching Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm">
            <span>In-App Match &amp; Verification Alerts</span>
            <input
              type="checkbox"
              checked={inAppNotifications}
              onChange={(e) => setInAppNotifications(e.target.checked)}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm">
            <span>Email Notifications (when provider configured)</span>
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contactMethod">Preferred Contact Method</Label>
              <Select
                id="contactMethod"
                value={contactMethod}
                onChange={(e) =>
                  setContactMethod(
                    e.target.value as "in_app" | "email" | "both"
                  )
                }
              >
                <option value="in_app">In-App Only</option>
                <option value="email">Email</option>
                <option value="both">Both</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="radius">Default Search Radius (km)</Label>
              <Input
                id="radius"
                type="number"
                min={1}
                max={500}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
              />
            </div>
          </div>

          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Preferences"}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
