"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ImagePlus,
  Lock,
  MapPin,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
  MAX_IMAGES_PER_REPORT,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InteractiveMap } from "@/components/map/InteractiveMap";

interface ReportFormProps {
  mode: "lost" | "found";
}

interface PreviewFile {
  file: File;
  url: string;
}

export function ReportForm({ mode }: ReportFormProps) {
  const isLost = mode === "lost";

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [approximateTime, setApproximateTime] = useState("");
  const [approximateLocation, setApproximateLocation] = useState("");
  const [exactLocation, setExactLocation] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [identifyingFeatures, setIdentifyingFeatures] = useState("");
  const [itemCondition, setItemCondition] = useState<string>(
    ITEM_CONDITIONS[1]
  );
  const [privateOwnershipClues, setPrivateOwnershipClues] = useState("");
  const [contactPreference, setContactPreference] = useState<
    "in_app" | "email" | "relay"
  >("in_app");
  const [privateContactValue, setPrivateContactValue] = useState("");

  const [previews, setPreviews] = useState<PreviewFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    id: string;
    visionStatus: string;
    visionError: string | null;
    matchesCount: number;
  } | null>(null);

  function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const chosen = Array.from(e.target.files || []);
    if (previews.length + chosen.length > MAX_IMAGES_PER_REPORT) {
      setError(`You can upload up to ${MAX_IMAGES_PER_REPORT} images per report.`);
      return;
    }

    const validated: PreviewFile[] = [];
    for (const file of chosen) {
      if (
        !ALLOWED_IMAGE_MIME_TYPES.includes(
          file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
        )
      ) {
        setError(
          `Unsupported file "${file.name}". Please upload JPEG, PNG, or WebP images.`
        );
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError(`"${file.name}" exceeds the 5 MB image size limit.`);
        return;
      }
      validated.push({ file, url: URL.createObjectURL(file) });
    }

    setPreviews((prev) => [...prev, ...validated]);
    e.target.value = "";
  }

  function removePreview(index: number) {
    setPreviews((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    setProgress(25);

    try {
      const payload = {
        report_type: mode,
        title,
        category,
        description,
        event_date: eventDate,
        approximate_time: approximateTime,
        approximate_location: approximateLocation,
        exact_location: exactLocation,
        lat,
        lng,
        color,
        brand,
        identifying_features: identifyingFeatures,
        item_condition: isLost ? null : itemCondition,
        private_ownership_clues: privateOwnershipClues,
        contact_preference: contactPreference,
        private_contact_value: privateContactValue,
      };

      const formData = new FormData();
      formData.append("payload", JSON.stringify(payload));
      for (const p of previews) {
        formData.append("images", p.file);
      }

      setProgress(60);
      const res = await fetch("/api/reports", {
        method: "POST",
        body: formData,
      });

      setProgress(90);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to submit report.");
        setSubmitting(false);
        setProgress(0);
        return;
      }

      setProgress(100);
      setResult({
        id: data.item.id,
        visionStatus: data.visionStatus,
        visionError: data.visionError,
        matchesCount: data.matchesCount,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error submitting report."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <Card className="max-w-2xl mx-auto border-emerald-500/30">
        <CardHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">
            {isLost ? "Lost Item Report Submitted" : "Found Item Report Submitted"}
          </CardTitle>
          <CardDescription>
            Report ID <span className="font-mono text-slate-300">{result.id}</span>{" "}
            processed by Reporting, Vision, and Matching Agents.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Vision Agent Status:</span>
              <span className="font-mono text-cyan-300">
                {result.visionStatus}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Candidate Matches Found:</span>
              <span className="font-bold text-white">{result.matchesCount}</span>
            </div>
            {result.visionError && (
              <p className="text-xs text-amber-300 pt-1">{result.visionError}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/matches">View Candidate Matches</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/my-reports">Go to My Reports</Link>
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setResult(null);
                setTitle("");
                setDescription("");
                setPreviews([]);
              }}
            >
              Submit Another Report
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Item Details</CardTitle>
              <CardDescription>
                {isLost
                  ? "Describe the item you lost. Public fields help match finders without exposing private clues."
                  : "Describe the item you found. Keep sensitive serial numbers out of public description."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="title">Item Name *</Label>
                  <Input
                    id="title"
                    required
                    minLength={3}
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      isLost
                        ? "e.g., Space Gray MacBook Pro 14"
                        : "e.g., Black Leather Wallet"
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="category">Category *</Label>
                  <Select
                    id="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Detailed Description *</Label>
                <Textarea
                  id="description"
                  required
                  minLength={10}
                  maxLength={4000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe size, material, visible markings, or context without revealing secret verification clues..."
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="color">Primary Color</Label>
                  <Input
                    id="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="e.g., Matte Black"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="brand">Brand / Make</Label>
                  <Input
                    id="brand"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g., Apple, Herschel"
                  />
                </div>
                {!isLost && (
                  <div className="space-y-1.5">
                    <Label htmlFor="condition">Item Condition</Label>
                    <Select
                      id="condition"
                      value={itemCondition}
                      onChange={(e) => setItemCondition(e.target.value)}
                    >
                      {ITEM_CONDITIONS.map((cond) => (
                        <option key={cond} value={cond}>
                          {cond}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="features">
                  {isLost
                    ? "Identifying Features (Public)"
                    : "Distinguishing Characteristics (Public)"}
                </Label>
                <Input
                  id="features"
                  value={identifyingFeatures}
                  onChange={(e) => setIdentifyingFeatures(e.target.value)}
                  placeholder="e.g., Small scratch on lower-left corner, blue lanyard attached"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Date, Time &amp; Location</CardTitle>
              <CardDescription>
                Only the approximate area and obfuscated coordinates are visible
                publicly.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="eventDate">
                    {isLost ? "Date Lost *" : "Date Found *"}
                  </Label>
                  <Input
                    id="eventDate"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="approxTime">Approximate Time</Label>
                  <Input
                    id="approxTime"
                    value={approximateTime}
                    onChange={(e) => setApproximateTime(e.target.value)}
                    placeholder="e.g., Around 3:30 PM"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="approxLoc">
                    Approximate Area / Neighborhood *
                  </Label>
                  <Input
                    id="approxLoc"
                    required
                    value={approximateLocation}
                    onChange={(e) => setApproximateLocation(e.target.value)}
                    placeholder="e.g., Downtown Transit Center, North Campus"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exactLoc">
                    Exact Location (Private — Never Public)
                  </Label>
                  <Input
                    id="exactLoc"
                    value={exactLocation}
                    onChange={(e) => setExactLocation(e.target.value)}
                    placeholder="e.g., Gate 4 bench near coffee kiosk"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    Optional: Click the map to pin approximate zone
                  </span>
                  {lat !== null && lng !== null && (
                    <span className="font-mono text-cyan-300">
                      {lat}, {lng}
                    </span>
                  )}
                </div>
                <InteractiveMap
                  items={[]}
                  heightClass="h-[240px]"
                  selectable
                  selectedLat={lat}
                  selectedLng={lng}
                  onSelectCoordinates={(newLat, newLng) => {
                    setLat(newLat);
                    setLng(newLng);
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Images */}
          <Card>
            <CardHeader>
              <CardTitle>Item Photos</CardTitle>
              <CardDescription>
                Upload up to {MAX_IMAGES_PER_REPORT} images (JPEG, PNG, WebP, max
                5 MB each). The Vision Agent extracts CLIP embeddings from the
                primary photo when configured.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-700 bg-slate-950/60 p-6 text-center hover:border-cyan-500/60 transition-colors">
                <UploadCloud className="h-8 w-8 text-cyan-400 mb-2" />
                <span className="text-sm font-medium text-slate-200">
                  Click to select images
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  {previews.length} / {MAX_IMAGES_PER_REPORT} attached
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleFilesSelected}
                  className="sr-only"
                />
              </label>

              {previews.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {previews.map((p, idx) => (
                    <div
                      key={p.url}
                      className="group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt={`Preview ${idx + 1}`}
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePreview(idx)}
                        aria-label="Remove image"
                        className="absolute right-2 top-2 rounded-lg bg-slate-950/80 p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      {idx === 0 && (
                        <span className="absolute bottom-2 left-2 rounded-md bg-cyan-500/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                          Primary
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Private Ownership Clues & Contact */}
          <Card className="border-violet-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-4 w-4 text-violet-400" />
                Private Ownership Verification Clues
              </CardTitle>
              <CardDescription>
                Strictly isolated in <code>item_private_details</code>. Never
                shown in public listings or public AI match explanations.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="privateClues">
                  {isLost
                    ? "Private Ownership Clues (Optional)"
                    : "Private Reference Clues for Verification (Recommended)"}
                </Label>
                <Textarea
                  id="privateClues"
                  value={privateOwnershipClues}
                  onChange={(e) => setPrivateOwnershipClues(e.target.value)}
                  placeholder="e.g., Engraving initials 'A.M.', last 4 digits of serial 9482, emergency card inside pocket..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contactPref">Safe Contact Preference</Label>
                <Select
                  id="contactPref"
                  value={contactPreference}
                  onChange={(e) =>
                    setContactPreference(
                      e.target.value as "in_app" | "email" | "relay"
                    )
                  }
                >
                  <option value="in_app">
                    In-App Recovery Relay (Recommended)
                  </option>
                  <option value="email">Verified Email Notification</option>
                  <option value="relay">Moderated Relay Only</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="privateContact">
                  Private Contact Note (Optional)
                </Label>
                <Input
                  id="privateContact"
                  value={privateContactValue}
                  onChange={(e) => setPrivateContactValue(e.target.value)}
                  placeholder="Only shared after verification approval"
                />
              </div>
            </CardContent>
          </Card>

          {submitting && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
              <div className="flex justify-between text-xs text-cyan-300">
                <span>Running Multi-Agent Report Pipeline...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting}
          >
            <ImagePlus className="h-4 w-4" />
            {submitting
              ? "Submitting & Running AI Matching..."
              : isLost
                ? "Submit Lost Item Report"
                : "Submit Found Item Report"}
          </Button>
        </div>
      </div>
    </form>
  );
}
