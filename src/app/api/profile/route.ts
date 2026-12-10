import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data: profile }, { data: preferences }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("user_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  return NextResponse.json({ profile, preferences });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    full_name?: string;
    phone?: string;
    email_notifications?: boolean;
    in_app_notifications?: boolean;
    preferred_contact_method?: "in_app" | "email" | "both";
    default_search_radius_km?: number;
    share_approximate_location?: boolean;
  };

  if (body.full_name !== undefined || body.phone !== undefined) {
    await supabase
      .from("profiles")
      .update({
        ...(body.full_name !== undefined ? { full_name: body.full_name.trim() } : {}),
        ...(body.phone !== undefined ? { phone: body.phone.trim() || null } : {}),
      })
      .eq("id", user.id);
  }

  const prefUpdate: Record<string, unknown> = {};
  if (typeof body.email_notifications === "boolean") {
    prefUpdate.email_notifications = body.email_notifications;
  }
  if (typeof body.in_app_notifications === "boolean") {
    prefUpdate.in_app_notifications = body.in_app_notifications;
  }
  if (body.preferred_contact_method) {
    prefUpdate.preferred_contact_method = body.preferred_contact_method;
  }
  if (typeof body.default_search_radius_km === "number") {
    prefUpdate.default_search_radius_km = Math.max(
      1,
      Math.min(500, body.default_search_radius_km)
    );
  }
  if (typeof body.share_approximate_location === "boolean") {
    prefUpdate.share_approximate_location = body.share_approximate_location;
  }

  if (Object.keys(prefUpdate).length > 0) {
    await supabase
      .from("user_preferences")
      .upsert({ user_id: user.id, ...prefUpdate }, { onConflict: "user_id" });
  }

  return NextResponse.json({ updated: true });
}
