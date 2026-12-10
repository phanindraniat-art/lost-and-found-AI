import { requireAuth } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { RecoveryCenterClient } from "@/features/recovery/RecoveryCenterClient";
import { Alert } from "@/components/ui/alert";
import type {
  CaseMessage,
  RecoveryCase,
  VerificationAttempt,
  VerificationChallenge,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function RecoveryCenterPage() {
  const auth = await requireAuth("/recovery");
  const supabase = await createServerSupabaseClient();

  if (!auth.configured || !supabase || !auth.userId) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold text-white">Recovery Center</h1>
        <Alert variant="warning">
          Connect Supabase and sign in to access ownership verification and
          safe handover coordination.
        </Alert>
      </div>
    );
  }

  const [casesRes, challengesRes, attemptsRes, messagesRes] = await Promise.all([
    supabase
      .from("recovery_cases")
      .select(
        `
        *,
        lost_item:items!recovery_cases_lost_item_id_fkey(*),
        found_item:items!recovery_cases_found_item_id_fkey(*)
      `
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("verification_challenges")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("verification_attempts")
      .select("*")
      .order("attempt_number", { ascending: true }),
    supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: true }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Recovery Center</h1>
        <p className="mt-1 text-sm text-slate-400">
          Complete private ownership verification, schedule safe public
          handovers, and track recovery history.
        </p>
      </div>

      <RecoveryCenterClient
        userId={auth.userId}
        cases={(casesRes.data as RecoveryCase[]) ?? []}
        challenges={(challengesRes.data as VerificationChallenge[]) ?? []}
        attempts={(attemptsRes.data as VerificationAttempt[]) ?? []}
        messages={(messagesRes.data as CaseMessage[]) ?? []}
      />
    </div>
  );
}
