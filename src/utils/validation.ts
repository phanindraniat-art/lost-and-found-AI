import { z } from "zod";
import { ITEM_CATEGORIES, ITEM_CONDITIONS } from "@/lib/constants";

export const itemReportSchema = z.object({
  report_type: z.enum(["lost", "found"]),
  title: z
    .string()
    .trim()
    .min(3, "Item name must be at least 3 characters")
    .max(160, "Item name must be under 160 characters"),
  category: z.enum(ITEM_CATEGORIES),
  description: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing the item")
    .max(4000, "Description must be under 4000 characters"),
  event_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid YYYY-MM-DD date"),
  approximate_time: z.string().trim().max(60).optional().or(z.literal("")),
  approximate_location: z
    .string()
    .trim()
    .min(2, "Approximate location/area is required")
    .max(160),
  exact_location: z.string().trim().max(240).optional().or(z.literal("")),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  color: z.string().trim().max(60).optional().or(z.literal("")),
  brand: z.string().trim().max(80).optional().or(z.literal("")),
  identifying_features: z.string().trim().max(600).optional().or(z.literal("")),
  item_condition: z
    .enum(ITEM_CONDITIONS)
    .optional()
    .or(z.literal(""))
    .nullable(),
  private_ownership_clues: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .or(z.literal("")),
  contact_preference: z.enum(["in_app", "email", "relay"]).default("in_app"),
  private_contact_value: z.string().trim().max(160).optional().or(z.literal("")),
});

export const verificationSubmitSchema = z.object({
  challenge_id: z.string().uuid(),
  answers: z.record(z.string().trim().min(1, "Answer cannot be empty").max(500)),
});

export const verificationReviewSchema = z.object({
  challenge_id: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "escalated"]),
  note: z.string().trim().max(500).optional(),
});

export const handoverScheduleSchema = z.object({
  case_id: z.string().uuid(),
  handover_location: z.string().trim().min(4).max(200),
  handover_scheduled_at: z.string().min(4),
  handover_notes: z.string().trim().max(600).optional(),
});

export const contactFormSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2500),
});

export type ItemReportInput = z.infer<typeof itemReportSchema>;
