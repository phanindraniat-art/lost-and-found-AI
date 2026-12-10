import { requireAuth } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MyReportsList } from "@/features/reports/MyReportsList";
import { Alert } from "@/components/ui/alert";
import type { Item } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MyReportsPage() {
  const auth = await requireAuth("/my-reports");
  const supabase = await createServerSupabaseClient();

  let items: Item[] = [];
  if (supabase && auth.userId) {
    const { data } = await supabase
      .from("items")
      .select("*, images:item_images(*)")
      .eq("reporter_id", auth.userId)
      .order("created_at", { ascending: false });
    items = (data as Item[]) ?? [];
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">My Reports</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your submitted lost and found item reports and trigger
          on-demand AI matching.
        </p>
      </div>

      {!auth.configured ? (
        <Alert variant="warning">
          Connect Supabase to view and manage your reports.
        </Alert>
      ) : (
        <MyReportsList initialItems={items} />
      )}
    </div>
  );
}
