import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { listEvents, undoLastEvent } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const packageId = request.nextUrl.searchParams.get("package_id") || undefined;
  return NextResponse.json({ events: listEvents(packageId) });
}

export async function POST(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const body = await request.json();
  if (body.action !== "undo") {
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  }
  const restored = undoLastEvent(body.package_id || undefined);
  if (!restored) return NextResponse.json({ error: "Nothing to undo" }, { status: 404 });
  return NextResponse.json({ package: restored });
}
