import { requireAuth } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProfileSettingsClient } from "@/features/profile/ProfileSettingsClient";
import type { UserPreferences } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const auth = await requireAuth("/profile");
  const supabase = await createServerSupabaseClient();

  let preferences: UserPreferences | null = null;
  if (supabase && auth.userId) {
    const { data } = await supabase
      .from("user_preferences")
      .select("*")
      .eq("user_id", auth.userId)
      .maybeSingle();
    preferences = data as UserPreferences | null;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">
          Profile &amp; Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your account details, matching radius, and notification
          channels.
        </p>
      </div>

      <ProfileSettingsClient
        profile={auth.profile}
        preferences={preferences}
      />
    </div>
  );
}
