import { requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { AdminDashboardClient } from "@/features/admin/AdminDashboardClient";
import { Alert } from "@/components/ui/alert";
import type {
  AdminReview,
  AuditLog,
  Item,
  MatchRecord,
  Profile,
  RecoveryCase,
  VerificationChallenge,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const auth = await requireAdmin();
  const admin = createAdminSupabaseClient();

  if (!auth.configured || !admin) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold text-white">
          Admin Supervision Dashboard
        </h1>
        <Alert variant="warning">
          Supabase Service Role configuration is required to access administrator
          moderation tools.
        </Alert>
      </div>
    );
  }

  const [
    usersRes,
    itemsRes,
    matchesRes,
    challengesRes,
    casesRes,
    reviewsRes,
    logsRes,
  ] = await Promise.all([
    admin.from("profiles").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("items").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("matches").select("*").order("created_at", { ascending: false }).limit(50),
    admin
      .from("verification_challenges")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("recovery_cases")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(50),
    admin
      .from("admin_reviews")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">
          Admin Supervision &amp; Moderation
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Review escalated verifications, moderate flagged reports, manage user
          accounts, and inspect security audit logs.
        </p>
      </div>

      <AdminDashboardClient
        users={(usersRes.data as Profile[]) ?? []}
        items={(itemsRes.data as Item[]) ?? []}
        matches={(matchesRes.data as MatchRecord[]) ?? []}
        challenges={(challengesRes.data as VerificationChallenge[]) ?? []}
        cases={(casesRes.data as RecoveryCase[]) ?? []}
        reviews={(reviewsRes.data as AdminReview[]) ?? []}
        auditLogs={(logsRes.data as AuditLog[]) ?? []}
      />
    </div>
  );
}
