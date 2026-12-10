import type { RecoveryStatus } from "@/types/database";

export const ITEM_CATEGORIES = [
  "Electronics & Devices",
  "Wallets & Cash",
  "Keys & Access Cards",
  "Bags & Luggage",
  "ID & Documents",
  "Jewelry & Watches",
  "Eyewear",
  "Clothing & Accessories",
  "Books & Stationery",
  "Pets & Pet Gear",
  "Sports & Fitness",
  "Other",
] as const;

export const ITEM_CONDITIONS = [
  "Like New",
  "Good",
  "Fair / Used",
  "Scratched / Worn",
  "Damaged",
] as const;

export const RECOVERY_STATUSES: RecoveryStatus[] = [
  "Reported",
  "Potential Match",
  "Verification Pending",
  "Verification Approved",
  "Handover Scheduled",
  "Successfully Recovered",
  "Disputed",
  "Rejected",
  "Cancelled",
];

export const STATUS_BADGE_STYLES: Record<RecoveryStatus, string> = {
  Reported: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  "Potential Match": "bg-violet-500/15 text-violet-300 border-violet-500/30",
  "Verification Pending": "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "Verification Approved": "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  "Handover Scheduled": "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  "Successfully Recovered": "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Disputed: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Rejected: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  Cancelled: "bg-slate-600/20 text-slate-400 border-slate-600/30",
};

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per image
export const MAX_IMAGES_PER_REPORT = 4;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const DEFAULT_MAP_CENTER = {
  lat: 37.7749,
  lng: -122.4194,
  label: "San Francisco Bay Area",
};

export const SAFE_HANDOVER_SUGGESTIONS = [
  "Local Police Station Safe Exchange Zone",
  "University Campus Security Desk",
  "Public Library Main Lobby",
  "Transit Center Customer Service Booth",
  "Municipal City Hall Reception",
];
