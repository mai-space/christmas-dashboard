import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { listPackages, packagesToCsv } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const csv = packagesToCsv(listPackages());
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="santa-board-gifts.csv"',
    },
  });
}
