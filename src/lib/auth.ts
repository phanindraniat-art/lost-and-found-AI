import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface AuthContext {
  configured: boolean;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
}

export async function getAuthContext(): Promise<AuthContext> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      userId: null,
      email: null,
      profile: null,
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      configured: true,
      userId: null,
      email: null,
      profile: null,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    configured: true,
    userId: user.id,
    email: user.email ?? null,
    profile: (profile as Profile | null) ?? null,
  };
}

export async function requireAuth(nextPath = "/dashboard"): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (ctx.configured && !ctx.userId) {
    redirect(`/auth/login?next=${encodeURIComponent(nextPath)}`);
  }
  return ctx;
}

export async function requireAdmin(): Promise<AuthContext> {
  const ctx = await requireAuth("/admin");
  if (
    ctx.configured &&
    ctx.profile?.role !== "admin" &&
    ctx.profile?.role !== "moderator"
  ) {
    redirect("/dashboard?error=unauthorized");
  }
  return ctx;
}
