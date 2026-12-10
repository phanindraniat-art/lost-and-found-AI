import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/env";

export async function GET() {
  const status = getIntegrationStatus();
  return NextResponse.json({
    ok: true,
    service: "FindIt AI",
    timestamp: new Date().toISOString(),
    integrations: status,
  });
}
