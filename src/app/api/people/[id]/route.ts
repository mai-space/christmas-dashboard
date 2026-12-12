import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { deletePerson, getPersonWithStats, updatePerson } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Ctx) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  const person = getPersonWithStats(id);
  if (!person) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ person, recipient: person });
}

export async function PATCH(request: NextRequest, context: Ctx) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  const body = await request.json();
  const person = updatePerson(id, {
    ...body,
    budget:
      body.budget === undefined
        ? undefined
        : body.budget === null || body.budget === ""
          ? null
          : Number(body.budget),
  });
  if (!person) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const withStats = getPersonWithStats(id)!;
  return NextResponse.json({ person: withStats, recipient: withStats });
}

export async function DELETE(request: NextRequest, context: Ctx) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  const ok = deletePerson(id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
