# FindIt AI – Intelligent Lost & Found Platform

**Tagline:** Lost It? Find It. Return It.

FindIt AI is a production-ready Next.js (App Router) + TypeScript + Supabase + pgvector web application that helps users recover lost belongings using multimodal AI matching, privacy-preserving geospatial zones, and multi-agent ownership verification.

---

## Architecture Highlights

- **Frontend & Serverless Backend:** Next.js App Router, React, TypeScript, Tailwind CSS, Lucide Icons, and accessible shadcn-style UI primitives (`vercel.json` configured for Vercel Functions).
- **Database, Auth, Storage & Vector Search:** Supabase PostgreSQL with `pgvector`, Row Level Security (RLS), Supabase Auth, and `item-images` / `private-evidence` Storage buckets.
- **Privacy Isolation:** Private ownership clues and exact street addresses are stored in `item_private_details` with strict RLS—never leaked in public listings or public AI match explanations. Map coordinates are obfuscated into ~450m zones.
- **AI Matching Engine:**
  $$S = 0.40 I + 0.30 D + 0.15 T + 0.15 L$$
  All signals are normalized to `[0, 1]`. Unavailable signals (such as missing CLIP image vectors) are dynamically reweighted across available signals instead of assuming a perfect score.
- **7-Agent Orchestrated Workflow (`src/services/agents/`):**
  1. **Reporting Agent** – Validation, obfuscation, and private clue isolation
  2. **Vision Agent** – CLIP 512-dim & semantic 1536-dim embeddings
  3. **Matching Agent** – pgvector RPC + weighted scoring
  4. **Verification Agent** – Private clue challenges, 3-attempt limits, admin escalation
  5. **Notification Agent** – In-app alerts & Resend transactional emails
  6. **Recovery Agent** – 9-state lifecycle, timeline history, safe public handovers
  7. **Admin Supervision Agent** – Anomaly detection & moderation escalations

---

## Local Development Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```

3. **Apply Supabase database schema:**
   Open your Supabase project **SQL Editor** and run `supabase/migrations/001_initial_schema.sql`.
   This enables `pgvector`, creates all 14 tables with foreign keys and indexes, configures Row Level Security policies, and creates storage buckets (`item-images`, `private-evidence`).

4. **Promote an admin user (optional):**
   After registering a user in the app, run in Supabase SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
   ```

5. **Run tests & dev server:**
   ```bash
   npm test
   npm run dev
   ```

---

## Vercel Deployment Instructions

1. Push this repository to **GitHub**.
2. Import the repository in **Vercel** (`https://vercel.com/new`).
3. Set Framework Preset to **Next.js** and Root Directory to the project root.
4. Add the following Environment Variables in **Vercel Project Settings -> Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL` (Required)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Required)
   - `SUPABASE_SERVICE_ROLE_KEY` (Required — Server-only, never expose to client)
   - `NEXT_PUBLIC_APP_URL` (Required — e.g. `https://your-app.vercel.app`)
   - `AI_EMBEDDING_API_KEY` (Optional — enables live CLIP & semantic embeddings; if omitted, system honestly operates in metadata-reweighted fallback mode)
   - `EMAIL_PROVIDER_API_KEY` (Optional — Resend API key for transactional emails; if omitted, notifications remain in-app and email status discloses non-delivery)
   - `MAPS_API_KEY` (Optional — OpenStreetMap/Leaflet works out of the box without any key)
5. In Supabase **Authentication -> URL Configuration**, add your Vercel URL (`https://your-app.vercel.app/auth/callback`) to **Redirect URLs**.
6. Deploy!
