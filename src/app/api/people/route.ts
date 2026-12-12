import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { createPerson, getPersonWithStats, listPeopleWithStats } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  return NextResponse.json({ people: listPeopleWithStats(), recipients: listPeopleWithStats() });
}

export async function POST(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const body = await request.json();
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const person = createPerson({ name: body.name, email: body.email, color: body.color });
  const withStats = getPersonWithStats(person.id)!;
  return NextResponse.json({ person: withStats, recipient: withStats }, { status: 201 });
}
