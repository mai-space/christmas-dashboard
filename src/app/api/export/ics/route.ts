import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { listPackages, packagesToIcs } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const ics = packagesToIcs(listPackages());
  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="santa-board.ics"',
    },
  });
}
