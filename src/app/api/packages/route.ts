import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { createPackage, listPackages, listPackagesForViewer, upsertFromEmail } from "@/lib/db";
import { PACKAGE_STATUSES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const viewer = request.nextUrl.searchParams.get("viewer");
  const packages = viewer ? listPackagesForViewer(viewer) : listPackages();
  return NextResponse.json({ packages });
}

export async function POST(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;

  const body = await request.json();
  const actor = auth.kind === "agent" ? `agent:${auth.name}` : "dashboard";

  if (body.from_email) {
    if (!body.title || !body.status || !PACKAGE_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: "title and valid status required" }, { status: 400 });
    }
    const pkg = upsertFromEmail({ ...body, actor });
    return NextResponse.json({ package: pkg }, { status: 201 });
  }

  if (!body.title) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }

  const pkg = createPackage({ ...body, actor });
  return NextResponse.json({ package: pkg }, { status: 201 });
}
