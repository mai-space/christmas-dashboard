import { NextRequest, NextResponse } from "next/server";
import { requireDashboardOrAgent } from "@/lib/auth";
import { createPerson, getPersonWithStats, listPeopleWithStats } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const recipients = listPeopleWithStats();
  return NextResponse.json({ recipients, people: recipients });
}

export async function POST(request: NextRequest) {
  const auth = requireDashboardOrAgent(request);
  if (auth instanceof Response) return auth;
  const body = await request.json();
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const person = createPerson({
    name: body.name,
    email: body.email,
    color: body.color,
    wishlist: body.wishlist,
    budget: body.budget == null || body.budget === "" ? null : Number(body.budget),
  });
  const withStats = getPersonWithStats(person.id)!;
  return NextResponse.json({ recipient: withStats, person: withStats }, { status: 201 });
}
