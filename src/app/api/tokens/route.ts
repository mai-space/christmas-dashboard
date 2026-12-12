import { NextRequest, NextResponse } from "next/server";
import { isDashboardAuthorized } from "@/lib/auth";
import { createAuthToken, listAuthTokens } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isDashboardAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ tokens: listAuthTokens() });
}

export async function POST(request: NextRequest) {
  if (!isDashboardAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json();
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const { token, record } = createAuthToken(body.name);
  return NextResponse.json({ token, record }, { status: 201 });
}
