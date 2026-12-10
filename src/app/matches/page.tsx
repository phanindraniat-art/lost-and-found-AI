import { getAuthContext } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MatchesExplorer } from "@/features/matches/MatchesExplorer";
import type { Item, MatchRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const [auth, integrations, supabase] = await Promise.all([
    getAuthContext(),
    Promise.resolve(getIntegrationStatus()),
    createServerSupabaseClient(),
  ]);

  let matches: MatchRecord[] = [];
  let publicItems: Item[] = [];

  if (supabase) {
    const itemsRes = await supabase
      .from("items")
      .select("*, images:item_images(*)")
      .eq("is_public", true)
      .eq("is_flagged", false)
      .order("created_at", { ascending: false })
      .limit(50);

    publicItems = (itemsRes.data as Item[]) ?? [];

    if (auth.userId) {
      const matchesRes = await supabase
        .from("matches")
        .select(
          `
          *,
          lost_item:items!matches_lost_item_id_fkey(*),
          found_item:items!matches_found_item_id_fkey(*)
        `
        )
        .order("overall_score", { ascending: false })
        .limit(30);

      matches = (matchesRes.data as MatchRecord[]) ?? [];
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">
          AI Match Explorer &amp; Location Map
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Review weighted candidate matches and filter privacy-safe lost and
          found zones.
        </p>
      </div>

      <MatchesExplorer
        initialMatches={matches}
        publicItems={publicItems}
        isLoggedIn={Boolean(auth.userId)}
        aiEmbeddingConfigured={integrations.aiEmbeddingConfigured}
      />
    </div>
  );
}
