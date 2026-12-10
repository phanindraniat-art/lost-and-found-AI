export type UserRole = "user" | "moderator" | "admin";

export type ReportType = "lost" | "found";

export type RecoveryStatus =
  | "Reported"
  | "Potential Match"
  | "Verification Pending"
  | "Verification Approved"
  | "Handover Scheduled"
  | "Successfully Recovered"
  | "Disputed"
  | "Rejected"
  | "Cancelled";

export type MatchStatus =
  | "pending"
  | "verification_requested"
  | "verified"
  | "rejected"
  | "disputed"
  | "escalated";

export type VerificationChallengeStatus =
  | "pending"
  | "submitted"
  | "approved"
  | "rejected"
  | "escalated"
  | "locked";

export type NotificationType =
  | "match_detected"
  | "report_response"
  | "verification_requested"
  | "verification_updated"
  | "handover_scheduled"
  | "item_recovered"
  | "admin_alert"
  | "system";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: UserRole;
  is_suspended: boolean;
  reputation_score: number;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  email_notifications: boolean;
  in_app_notifications: boolean;
  match_threshold: number;
  preferred_contact_method: "in_app" | "email" | "both";
  default_search_radius_km: number;
  share_approximate_location: boolean;
  created_at: string;
  updated_at: string;
}

export interface ItemImage {
  id: string;
  item_id: string;
  uploader_id: string;
  storage_path: string;
  bucket_name: string;
  is_private: boolean;
  is_primary: boolean;
  mime_type: string;
  file_size_bytes: number;
  width: number | null;
  height: number | null;
  created_at: string;
  public_url?: string;
}

export interface Item {
  id: string;
  reporter_id: string;
  report_type: ReportType;
  title: string;
  category: string;
  description: string;
  event_date: string;
  approximate_time: string | null;
  event_timestamp: string | null;
  approximate_location: string;
  approx_lat: number | null;
  approx_lng: number | null;
  color: string | null;
  brand: string | null;
  identifying_features: string | null;
  item_condition: string | null;
  contact_preference: "in_app" | "email" | "relay";
  status: RecoveryStatus;
  is_public: boolean;
  is_flagged: boolean;
  flag_reason: string | null;
  agent_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  images?: ItemImage[];
}

export interface ItemPrivateDetails {
  item_id: string;
  reporter_id: string;
  private_ownership_clues: string | null;
  exact_location: string | null;
  exact_lat: number | null;
  exact_lng: number | null;
  private_contact_value: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemEmbedding {
  item_id: string;
  image_embedding: number[] | null;
  text_embedding: number[] | null;
  image_model: string | null;
  text_model: string | null;
  embedding_status: "pending" | "ready" | "partial" | "unavailable" | "error";
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchRecord {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  overall_score: number;
  image_score: number | null;
  description_score: number | null;
  time_score: number | null;
  location_score: number | null;
  applied_weights: Record<string, number>;
  explanation: string;
  matching_characteristics: string[];
  ai_provider_status: string;
  status: MatchStatus;
  created_at: string;
  updated_at: string;
  lost_item?: Item;
  found_item?: Item;
}

export interface VerificationChallenge {
  id: string;
  match_id: string;
  item_id: string;
  owner_id: string;
  claimant_id: string;
  prompt_questions: string[];
  max_attempts: number;
  attempts_used: number;
  status: VerificationChallengeStatus;
  reviewed_by: string | null;
  decision_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface VerificationAttempt {
  id: string;
  challenge_id: string;
  claimant_id: string;
  attempt_number: number;
  submitted_answers: Record<string, string>;
  similarity_assessment: number | null;
  outcome: "passed_review" | "needs_admin" | "mismatch" | "locked";
  evaluator_notes: string | null;
  created_at: string;
}

export interface TimelineEntry {
  status: RecoveryStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface RecoveryCase {
  id: string;
  match_id: string | null;
  lost_item_id: string;
  found_item_id: string | null;
  owner_id: string;
  finder_id: string | null;
  status: RecoveryStatus;
  handover_location: string | null;
  handover_scheduled_at: string | null;
  handover_notes: string | null;
  owner_confirmed_at: string | null;
  finder_confirmed_at: string | null;
  timeline: TimelineEntry[];
  created_at: string;
  updated_at: string;
  lost_item?: Item;
  found_item?: Item;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  related_item_id: string | null;
  related_match_id: string | null;
  related_case_id: string | null;
  action_url: string | null;
  is_read: boolean;
  email_sent: boolean;
  email_status: string | null;
  created_at: string;
}

export interface CaseMessage {
  id: string;
  recovery_case_id: string;
  sender_id: string;
  content: string;
  is_system: boolean;
  created_at: string;
  sender?: Pick<Profile, "id" | "full_name" | "role">;
}

export interface AdminReview {
  id: string;
  target_type: "item" | "match" | "verification" | "recovery_case" | "user";
  target_id: string;
  flagged_by: string;
  reason: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "in_review" | "resolved" | "dismissed";
  reviewer_id: string | null;
  resolution_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface IntegrationStatus {
  supabaseConfigured: boolean;
  supabaseAdminConfigured: boolean;
  aiEmbeddingConfigured: boolean;
  emailConfigured: boolean;
  mapsApiConfigured: boolean;
  appUrl: string;
}
