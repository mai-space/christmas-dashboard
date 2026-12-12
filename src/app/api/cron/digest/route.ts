import { NextRequest, NextResponse } from "next/server";
import { buildDailyDigest } from "@/lib/db";
import { sendNotification } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return true;
  const header = request.headers.get("authorization");
  const bearer = header?.match(/^Bearer\s+(.+)$/i)?.[1];
  return bearer === secret || request.headers.get("x-cron-secret") === secret;
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = buildDailyDigest();
  const sent = await sendNotification({ title: "Santa Board daily digest", body });
  return NextResponse.json({ ok: true, sent, preview: body });
}

export async function GET(request: NextRequest) {
  return POST(request);
}
