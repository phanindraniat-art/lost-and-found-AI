import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/services/audit";

async function verifyAdminAccess() {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return { error: "Not configured", status: 503 as const };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Unauthorized", status: 401 as const };
  }
  const { data: profile } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.role !== "admin" && profile.role !== "moderator")) {
    return { error: "Administrator access required", status: 403 as const };
  }

  return { admin, userId: user.id, role: profile.role };
}

export async function GET() {
  const auth = await verifyAdminAccess();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { admin } = auth;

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

  return NextResponse.json({
    users: usersRes.data ?? [],
    items: itemsRes.data ?? [],
    matches: matchesRes.data ?? [],
    challenges: challengesRes.data ?? [],
    cases: casesRes.data ?? [],
    reviews: reviewsRes.data ?? [],
    auditLogs: logsRes.data ?? [],
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await verifyAdminAccess();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { admin, userId, role } = auth;
  const body = (await request.json()) as {
    action:
      | "resolve_review"
      | "toggle_flag_item"
      | "toggle_suspend_user"
      | "set_user_role"
      | "override_match";
    target_id: string;
    status?: string;
    note?: string;
    value?: boolean | string;
  };

  if (!body.action || !body.target_id) {
    return NextResponse.json(
      { error: "action and target_id are required." },
      { status: 400 }
    );
  }

  if (body.action === "resolve_review") {
    await admin
      .from("admin_reviews")
      .update({
        status: (body.status as string) || "resolved",
        reviewer_id: userId,
        resolution_notes: body.note || "Reviewed by administrator.",
      })
      .eq("id", body.target_id);
  } else if (body.action === "toggle_flag_item") {
    await admin
      .from("items")
      .update({
        is_flagged: Boolean(body.value),
        flag_reason: body.value ? body.note || "Flagged by moderator" : null,
      })
      .eq("id", body.target_id);
  } else if (body.action === "toggle_suspend_user") {
    if (role !== "admin") {
      return NextResponse.json(
        { error: "Only full administrators can suspend accounts." },
        { status: 403 }
      );
    }
    await admin
      .from("profiles")
      .update({ is_suspended: Boolean(body.value) })
      .eq("id", body.target_id);
  } else if (body.action === "set_user_role") {
    if (role !== "admin") {
      return NextResponse.json(
        { error: "Only full administrators can modify user roles." },
        { status: 403 }
      );
    }
    await admin
      .from("profiles")
      .update({ role: body.value })
      .eq("id", body.target_id);
  } else if (body.action === "override_match") {
    await admin
      .from("matches")
      .update({ status: (body.status as string) || "verified" })
      .eq("id", body.target_id);
  }

  await recordAuditLog({
    actorId: userId,
    actorRole: role,
    action: `admin_${body.action}`,
    resourceType: "admin_action",
    resourceId: body.target_id,
    details: { status: body.status, note: body.note, value: body.value },
  });

  return NextResponse.json({ ok: true });
}
