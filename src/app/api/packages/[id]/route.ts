import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { deletePackage, getPackage, listEvents, updatePackage } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Ctx) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  const pkg = getPackage(id);
  if (!pkg) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ package: pkg, events: listEvents(id) });
}

export async function PATCH(request: NextRequest, context: Ctx) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  const body = await request.json();
  const actor = auth.kind === "agent" ? `agent:${auth.name}` : "dashboard";
  try {
    const updated = updatePackage(id, { ...body, actor });
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ package: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest, context: Ctx) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  const ok = deletePackage(id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
