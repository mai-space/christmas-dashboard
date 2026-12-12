import { NextRequest, NextResponse } from "next/server";
import { requireAgentAuth } from "@/lib/auth";
import { ingestMail } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = requireAgentAuth(request);
  if (auth instanceof Response) return auth;

  const body = await request.json();
  const result = ingestMail({
    ...body,
    actor: `agent:${auth.name}`,
  });

  return NextResponse.json(
    {
      duplicate: result.duplicate,
      package: result.package,
    },
    { status: result.duplicate ? 200 : 201 },
  );
}
