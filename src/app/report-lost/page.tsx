import { requireAuth } from "@/lib/auth";
import { ReportForm } from "@/features/reports/ReportForm";

export const dynamic = "force-dynamic";

export default async function ReportLostPage() {
  await requireAuth("/report-lost");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Report a Lost Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Provide accurate details and optional private ownership clues so FindIt
          AI can match and protect your claim.
        </p>
      </div>
      <ReportForm mode="lost" />
    </div>
  );
}
