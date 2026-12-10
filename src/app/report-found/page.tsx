import { requireAuth } from "@/lib/auth";
import { ReportForm } from "@/features/reports/ReportForm";

export const dynamic = "force-dynamic";

export default async function ReportFoundPage() {
  await requireAuth("/report-found");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Report a Found Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload photos and approximate location. Keep exact address and
          identifying secrets private for ownership verification.
        </p>
      </div>
      <ReportForm mode="found" />
    </div>
  );
}
