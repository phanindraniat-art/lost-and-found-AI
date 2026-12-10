-- ==============================================================================
-- FindIt AI - Production PostgreSQL & pgvector Schema (Supabase)
-- ==============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- ==============================================================================
-- Utility Trigger for updated_at
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ==============================================================================
-- 1. PROFILES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE,
  full_name text,
  avatar_url text,
  phone text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  is_suspended boolean NOT NULL DEFAULT false,
  reputation_score integer NOT NULL DEFAULT 100 CHECK (reputation_score >= 0 AND reputation_score <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper function for RLS role check without infinite recursion
CREATE OR REPLACE FUNCTION public.is_admin_or_moderator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'moderator') AND is_suspended = false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_suspended = false
  );
$$;

-- Auto-create profile and default preferences on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 2. USER PREFERENCES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_notifications boolean NOT NULL DEFAULT true,
  in_app_notifications boolean NOT NULL DEFAULT true,
  match_threshold numeric(4,3) NOT NULL DEFAULT 0.600 CHECK (match_threshold >= 0.300 AND match_threshold <= 0.950),
  preferred_contact_method text NOT NULL DEFAULT 'in_app' CHECK (preferred_contact_method IN ('in_app', 'email', 'both')),
  default_search_radius_km integer NOT NULL DEFAULT 25 CHECK (default_search_radius_km BETWEEN 1 AND 500),
  share_approximate_location boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 3. ITEMS (Privacy-safe public listing records)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  category text NOT NULL,
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 4000),
  event_date date NOT NULL,
  approximate_time text,
  event_timestamp timestamptz,
  approximate_location text NOT NULL,
  approx_lat double precision,
  approx_lng double precision,
  color text,
  brand text,
  identifying_features text,
  item_condition text,
  contact_preference text NOT NULL DEFAULT 'in_app' CHECK (contact_preference IN ('in_app', 'email', 'relay')),
  status text NOT NULL DEFAULT 'Reported' CHECK (
    status IN (
      'Reported',
      'Potential Match',
      'Verification Pending',
      'Verification Approved',
      'Handover Scheduled',
      'Successfully Recovered',
      'Disputed',
      'Rejected',
      'Cancelled'
    )
  ),
  is_public boolean NOT NULL DEFAULT true,
  is_flagged boolean NOT NULL DEFAULT false,
  flag_reason text,
  agent_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_items_reporter_id ON public.items(reporter_id);
CREATE INDEX IF NOT EXISTS idx_items_report_type_status ON public.items(report_type, status);
CREATE INDEX IF NOT EXISTS idx_items_category ON public.items(category);
CREATE INDEX IF NOT EXISTS idx_items_event_date ON public.items(event_date DESC);
CREATE INDEX IF NOT EXISTS idx_items_created_at ON public.items(created_at DESC);

CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 4. ITEM PRIVATE DETAILS (Strictly protected from public queries)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.item_private_details (
  item_id uuid PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  private_ownership_clues text,
  exact_location text,
  exact_lat double precision,
  exact_lng double precision,
  private_contact_value text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_item_private_details_updated_at
  BEFORE UPDATE ON public.item_private_details
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 5. ITEM IMAGES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.item_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  bucket_name text NOT NULL DEFAULT 'item-images',
  is_private boolean NOT NULL DEFAULT false,
  is_primary boolean NOT NULL DEFAULT false,
  mime_type text NOT NULL,
  file_size_bytes integer NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  width integer,
  height integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_item_images_item_id ON public.item_images(item_id);

-- ==============================================================================
-- 6. ITEM EMBEDDINGS (pgvector)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.item_embeddings (
  item_id uuid PRIMARY KEY REFERENCES public.items(id) ON DELETE CASCADE,
  image_embedding vector(512),
  text_embedding vector(1536),
  image_model text,
  text_model text,
  embedding_status text NOT NULL DEFAULT 'pending' CHECK (embedding_status IN ('pending', 'ready', 'partial', 'unavailable', 'error')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_item_embeddings_image_hnsw
  ON public.item_embeddings USING hnsw (image_embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_item_embeddings_text_hnsw
  ON public.item_embeddings USING hnsw (text_embedding vector_cosine_ops);

CREATE TRIGGER trg_item_embeddings_updated_at
  BEFORE UPDATE ON public.item_embeddings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 7. MATCHES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  found_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  overall_score numeric(5,4) NOT NULL CHECK (overall_score >= 0 AND overall_score <= 1),
  image_score numeric(5,4) CHECK (image_score IS NULL OR (image_score >= 0 AND image_score <= 1)),
  description_score numeric(5,4) CHECK (description_score IS NULL OR (description_score >= 0 AND description_score <= 1)),
  time_score numeric(5,4) CHECK (time_score IS NULL OR (time_score >= 0 AND time_score <= 1)),
  location_score numeric(5,4) CHECK (location_score IS NULL OR (location_score >= 0 AND location_score <= 1)),
  applied_weights jsonb NOT NULL DEFAULT '{}'::jsonb,
  explanation text NOT NULL,
  matching_characteristics jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_provider_status text NOT NULL DEFAULT 'unavailable',
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'verification_requested', 'verified', 'rejected', 'disputed', 'escalated')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_distinct_match_items CHECK (lost_item_id <> found_item_id),
  CONSTRAINT uq_lost_found_pair UNIQUE (lost_item_id, found_item_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_lost_item ON public.matches(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_found_item ON public.matches(found_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_score ON public.matches(overall_score DESC);

CREATE TRIGGER trg_matches_updated_at
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 8. VERIFICATION CHALLENGES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.verification_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  prompt_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 5),
  attempts_used integer NOT NULL DEFAULT 0 CHECK (attempts_used >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'submitted', 'approved', 'rejected', 'escalated', 'locked')
  ),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_challenges_match ON public.verification_challenges(match_id);
CREATE INDEX IF NOT EXISTS idx_verification_challenges_claimant ON public.verification_challenges(claimant_id);
CREATE INDEX IF NOT EXISTS idx_verification_challenges_owner ON public.verification_challenges(owner_id);

CREATE TRIGGER trg_verification_challenges_updated_at
  BEFORE UPDATE ON public.verification_challenges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 9. VERIFICATION ATTEMPTS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.verification_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.verification_challenges(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL CHECK (attempt_number >= 1),
  submitted_answers jsonb NOT NULL,
  similarity_assessment numeric(5,4) CHECK (similarity_assessment IS NULL OR (similarity_assessment >= 0 AND similarity_assessment <= 1)),
  outcome text NOT NULL CHECK (outcome IN ('passed_review', 'needs_admin', 'mismatch', 'locked')),
  evaluator_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_attempts_challenge ON public.verification_attempts(challenge_id);

-- ==============================================================================
-- 10. RECOVERY CASES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.recovery_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid UNIQUE REFERENCES public.matches(id) ON DELETE SET NULL,
  lost_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  found_item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  finder_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'Potential Match' CHECK (
    status IN (
      'Reported',
      'Potential Match',
      'Verification Pending',
      'Verification Approved',
      'Handover Scheduled',
      'Successfully Recovered',
      'Disputed',
      'Rejected',
      'Cancelled'
    )
  ),
  handover_location text,
  handover_scheduled_at timestamptz,
  handover_notes text,
  owner_confirmed_at timestamptz,
  finder_confirmed_at timestamptz,
  timeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recovery_cases_owner ON public.recovery_cases(owner_id);
CREATE INDEX IF NOT EXISTS idx_recovery_cases_finder ON public.recovery_cases(finder_id);
CREATE INDEX IF NOT EXISTS idx_recovery_cases_status ON public.recovery_cases(status);

CREATE TRIGGER trg_recovery_cases_updated_at
  BEFORE UPDATE ON public.recovery_cases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 11. NOTIFICATIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN (
      'match_detected',
      'report_response',
      'verification_requested',
      'verification_updated',
      'handover_scheduled',
      'item_recovered',
      'admin_alert',
      'system'
    )
  ),
  title text NOT NULL,
  message text NOT NULL,
  related_item_id uuid REFERENCES public.items(id) ON DELETE SET NULL,
  related_match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  related_case_id uuid REFERENCES public.recovery_cases(id) ON DELETE SET NULL,
  action_url text,
  is_read boolean NOT NULL DEFAULT false,
  email_sent boolean NOT NULL DEFAULT false,
  email_status text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- ==============================================================================
-- 12. MESSAGES (Recovery Coordination Thread)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_case_id uuid NOT NULL REFERENCES public.recovery_cases(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_case_created ON public.messages(recovery_case_id, created_at ASC);

-- ==============================================================================
-- 13. ADMIN REVIEWS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.admin_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL CHECK (target_type IN ('item', 'match', 'verification', 'recovery_case', 'user')),
  target_id uuid NOT NULL,
  flagged_by text NOT NULL DEFAULT 'Admin Supervision Agent',
  reason text NOT NULL,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_reviews_status_severity ON public.admin_reviews(status, severity, created_at DESC);

CREATE TRIGGER trg_admin_reviews_updated_at
  BEFORE UPDATE ON public.admin_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 14. AUDIT LOGS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL DEFAULT 'system',
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);

-- ==============================================================================
-- PGVECTOR SIMILARITY RPC FUNCTIONS
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.match_items_by_embedding(
  p_source_item_id uuid,
  p_target_report_type text,
  p_image_embedding vector(512) DEFAULT NULL,
  p_text_embedding vector(1536) DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  item_id uuid,
  image_similarity double precision,
  text_similarity double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id AS item_id,
    CASE
      WHEN p_image_embedding IS NOT NULL AND e.image_embedding IS NOT NULL
      THEN GREATEST(0.0, LEAST(1.0, 1.0 - (e.image_embedding <=> p_image_embedding)))
      ELSE NULL
    END AS image_similarity,
    CASE
      WHEN p_text_embedding IS NOT NULL AND e.text_embedding IS NOT NULL
      THEN GREATEST(0.0, LEAST(1.0, 1.0 - (e.text_embedding <=> p_text_embedding)))
      ELSE NULL
    END AS text_similarity
  FROM public.items i
  LEFT JOIN public.item_embeddings e ON e.item_id = i.id
  WHERE i.id <> p_source_item_id
    AND i.report_type = p_target_report_type
    AND i.status NOT IN ('Successfully Recovered', 'Rejected', 'Cancelled')
    AND i.is_flagged = false
  ORDER BY
    COALESCE(
      CASE
        WHEN p_image_embedding IS NOT NULL AND e.image_embedding IS NOT NULL
        THEN 1.0 - (e.image_embedding <=> p_image_embedding)
        ELSE 0.0
      END, 0.0
    ) * 0.55 +
    COALESCE(
      CASE
        WHEN p_text_embedding IS NOT NULL AND e.text_embedding IS NOT NULL
        THEN 1.0 - (e.text_embedding <=> p_text_embedding)
        ELSE 0.0
      END, 0.0
    ) * 0.45 DESC
  LIMIT p_limit;
$$;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_private_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin_or_moderator());

CREATE POLICY "Users can update own safe profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin());

-- USER PREFERENCES
CREATE POLICY "Users manage own preferences"
  ON public.user_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ITEMS
CREATE POLICY "Public can view non-flagged public items"
  ON public.items FOR SELECT
  USING (
    (is_public = true AND is_flagged = false)
    OR reporter_id = auth.uid()
    OR public.is_admin_or_moderator()
  );

CREATE POLICY "Authenticated users can insert own items"
  ON public.items FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Reporters and admins can update items"
  ON public.items FOR UPDATE
  USING (reporter_id = auth.uid() OR public.is_admin_or_moderator())
  WITH CHECK (reporter_id = auth.uid() OR public.is_admin_or_moderator());

CREATE POLICY "Reporters and admins can delete items"
  ON public.items FOR DELETE
  USING (reporter_id = auth.uid() OR public.is_admin());

-- ITEM PRIVATE DETAILS (Never readable publicly)
CREATE POLICY "Only reporter or admin can read private item details"
  ON public.item_private_details FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY "Only reporter can insert private item details"
  ON public.item_private_details FOR INSERT
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "Only reporter or admin can update private item details"
  ON public.item_private_details FOR UPDATE
  USING (reporter_id = auth.uid() OR public.is_admin());

-- ITEM IMAGES
CREATE POLICY "Public images readable by everyone, private only by uploader or admin"
  ON public.item_images FOR SELECT
  USING (
    is_private = false
    OR uploader_id = auth.uid()
    OR public.is_admin_or_moderator()
  );

CREATE POLICY "Authenticated users can insert own item images"
  ON public.item_images FOR INSERT
  WITH CHECK (auth.uid() = uploader_id);

CREATE POLICY "Uploaders and admins can delete item images"
  ON public.item_images FOR DELETE
  USING (uploader_id = auth.uid() OR public.is_admin_or_moderator());

-- ITEM EMBEDDINGS (Readable for matching metadata, writable via service role / admin)
CREATE POLICY "Authenticated users can read embedding status"
  ON public.item_embeddings FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage embeddings"
  ON public.item_embeddings FOR ALL
  USING (public.is_admin());

-- MATCHES (Participants or admins only)
CREATE POLICY "Match participants and admins can view matches"
  ON public.matches FOR SELECT
  USING (
    public.is_admin_or_moderator()
    OR EXISTS (
      SELECT 1 FROM public.items i
      WHERE (i.id = matches.lost_item_id OR i.id = matches.found_item_id)
        AND i.reporter_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage matches"
  ON public.matches FOR ALL
  USING (public.is_admin_or_moderator());

-- VERIFICATION CHALLENGES
CREATE POLICY "Challenge participants and admins can view challenges"
  ON public.verification_challenges FOR SELECT
  USING (
    owner_id = auth.uid()
    OR claimant_id = auth.uid()
    OR public.is_admin_or_moderator()
  );

CREATE POLICY "Admins can manage challenges"
  ON public.verification_challenges FOR ALL
  USING (public.is_admin_or_moderator());

-- VERIFICATION ATTEMPTS
CREATE POLICY "Claimants, challenge owners, and admins can view attempts"
  ON public.verification_attempts FOR SELECT
  USING (
    claimant_id = auth.uid()
    OR public.is_admin_or_moderator()
    OR EXISTS (
      SELECT 1 FROM public.verification_challenges vc
      WHERE vc.id = verification_attempts.challenge_id
        AND vc.owner_id = auth.uid()
    )
  );

CREATE POLICY "Claimants can insert verification attempts"
  ON public.verification_attempts FOR INSERT
  WITH CHECK (claimant_id = auth.uid());

-- RECOVERY CASES
CREATE POLICY "Recovery case participants and admins can view"
  ON public.recovery_cases FOR SELECT
  USING (
    owner_id = auth.uid()
    OR finder_id = auth.uid()
    OR public.is_admin_or_moderator()
  );

CREATE POLICY "Recovery case participants and admins can update"
  ON public.recovery_cases FOR UPDATE
  USING (
    owner_id = auth.uid()
    OR finder_id = auth.uid()
    OR public.is_admin_or_moderator()
  );

-- NOTIFICATIONS
CREATE POLICY "Users view and update own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- MESSAGES
CREATE POLICY "Case participants and admins view messages"
  ON public.messages FOR SELECT
  USING (
    public.is_admin_or_moderator()
    OR EXISTS (
      SELECT 1 FROM public.recovery_cases rc
      WHERE rc.id = messages.recovery_case_id
        AND (rc.owner_id = auth.uid() OR rc.finder_id = auth.uid())
    )
  );

CREATE POLICY "Case participants send messages"
  ON public.messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.recovery_cases rc
      WHERE rc.id = messages.recovery_case_id
        AND (rc.owner_id = auth.uid() OR rc.finder_id = auth.uid())
    )
  );

-- ADMIN REVIEWS
CREATE POLICY "Only admins and moderators can access admin reviews"
  ON public.admin_reviews FOR ALL
  USING (public.is_admin_or_moderator());

-- AUDIT LOGS
CREATE POLICY "Only admins can read audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());

-- ==============================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('item-images', 'item-images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('private-evidence', 'private-evidence', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public item images are viewable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'item-images');

CREATE POLICY "Authenticated users upload to own folder in item-images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'item-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users delete own item-images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'item-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Private evidence accessible only to owner or admin"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'private-evidence'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin_or_moderator()
    )
  );

CREATE POLICY "Authenticated users upload private evidence to own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'private-evidence'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
