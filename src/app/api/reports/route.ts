import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGES_PER_REPORT,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/constants";
import { checkRateLimit } from "@/utils/rate-limit";
import { itemReportSchema } from "@/utils/validation";
import { orchestrateNewReportPipeline } from "@/services/agents/orchestrator";

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      {
        error: "Supabase is not configured.",
        items: [],
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const reportType = searchParams.get("type");
  const category = searchParams.get("category");
  const queryText = searchParams.get("q")?.trim();
  const area = searchParams.get("area")?.trim();
  const mineOnly = searchParams.get("mine") === "true";

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let dbQuery = supabase
    .from("items")
    .select("*, images:item_images(*)")
    .order("created_at", { ascending: false })
    .limit(60);

  if (mineOnly) {
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    dbQuery = dbQuery.eq("reporter_id", user.id);
  } else {
    dbQuery = dbQuery.eq("is_public", true).eq("is_flagged", false);
  }

  if (reportType === "lost" || reportType === "found") {
    dbQuery = dbQuery.eq("report_type", reportType);
  }
  if (category && category !== "All") {
    dbQuery = dbQuery.eq("category", category);
  }
  if (area) {
    dbQuery = dbQuery.ilike("approximate_location", `%${area}%`);
  }
  if (queryText) {
    dbQuery = dbQuery.or(
      `title.ilike.%${queryText}%,description.ilike.%${queryText}%,brand.ilike.%${queryText}%,color.ilike.%${queryText}%`
    );
  }

  const { data, error } = await dbQuery;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Database connection is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required to submit a report." },
      { status: 401 }
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`report:${user.id}`, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before submitting another report." },
      { status: 429 }
    );
  }

  const formData = await request.formData();
  const rawPayload = formData.get("payload");
  if (typeof rawPayload !== "string") {
    return NextResponse.json(
      { error: "Missing report payload." },
      { status: 400 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawPayload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const validated = itemReportSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      {
        error: validated.error.errors.map((e) => e.message).join("; "),
      },
      { status: 400 }
    );
  }

  // Validate image uploads before creating DB rows
  const files = formData
    .getAll("images")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length > MAX_IMAGES_PER_REPORT) {
    return NextResponse.json(
      { error: `Maximum ${MAX_IMAGES_PER_REPORT} images allowed per report.` },
      { status: 400 }
    );
  }

  for (const file of files) {
    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      return NextResponse.json(
        { error: `Unsupported image format: ${file.type}. Use JPEG, PNG, or WebP.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `Image "${file.name}" exceeds the 5 MB size limit.` },
        { status: 400 }
      );
    }
  }

  let primaryBuffer: ArrayBuffer | null = null;
  let primaryMime: string | null = null;
  const preparedFiles: Array<{
    file: File;
    buffer: ArrayBuffer;
    ext: string;
  }> = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const buffer = await file.arrayBuffer();
    if (i === 0) {
      primaryBuffer = buffer;
      primaryMime = file.type;
    }
    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg";
    preparedFiles.push({ file, buffer, ext });
  }

  // Run multi-agent pipeline (Reporting -> Vision -> Matching -> Notification -> Supervision)
  const pipeline = await orchestrateNewReportPipeline({
    reporterId: user.id,
    input: validated.data,
    primaryImageBuffer: primaryBuffer,
    primaryImageMimeType: primaryMime,
    ipAddress: ip,
  });

  if (!pipeline.success || !pipeline.item) {
    return NextResponse.json(
      { error: pipeline.error || "Unable to create report." },
      { status: 400 }
    );
  }

  // Upload images to Supabase Storage bucket `item-images`
  const uploadedRecords = [];
  for (let i = 0; i < preparedFiles.length; i++) {
    const { file, buffer, ext } = preparedFiles[i];
    const storagePath = `${user.id}/${pipeline.item.id}/${Date.now()}-${i}.${ext}`;
    const { error: uploadErr } = await admin.storage
      .from("item-images")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (!uploadErr) {
      const { data: imgRow } = await admin
        .from("item_images")
        .insert({
          item_id: pipeline.item.id,
          uploader_id: user.id,
          storage_path: storagePath,
          bucket_name: "item-images",
          is_private: false,
          is_primary: i === 0,
          mime_type: file.type,
          file_size_bytes: file.size,
        })
        .select("*")
        .single();
      if (imgRow) uploadedRecords.push(imgRow);
    }
  }

  return NextResponse.json(
    {
      item: pipeline.item,
      images: uploadedRecords,
      visionStatus: pipeline.visionStatus,
      visionError: pipeline.visionError,
      matchesCount: pipeline.matchesCount,
    },
    { status: 201 }
  );
}
