import { NextRequest, NextResponse } from "next/server";
import { isDashboardAuthorized } from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isDashboardAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    snow: getSetting("snow", "1") !== "0",
  });
}

export async function PATCH(request: NextRequest) {
  if (!isDashboardAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json();
  if (typeof body.snow === "boolean") {
    setSetting("snow", body.snow ? "1" : "0");
  }
  return NextResponse.json({ snow: getSetting("snow", "1") !== "0" });
}
