import { NextRequest } from "next/server";
import { verifyAuthToken } from "./db";

/** Dashboard UI uses a shared cookie/session bypass via DASHBOARD_SECRET or open local mode. */
export function isDashboardAuthorized(request: NextRequest): boolean {
  const secret = process.env.DASHBOARD_SECRET?.trim();
  if (!secret) return true;
  const header = request.headers.get("x-dashboard-secret");
  const cookie = request.cookies.get("advent_dashboard")?.value;
  return header === secret || cookie === secret;
}

export function getBearerToken(request: NextRequest): string | null {
  const auth = request.headers.get("authorization");
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? null;
}

export function requireAgentAuth(request: NextRequest): { id: string; name: string } | Response {
  const token = getBearerToken(request);
  if (!token) {
    return new Response(JSON.stringify({ error: "Missing Bearer token" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  const agent = verifyAuthToken(token);
  if (!agent) {
    return new Response(JSON.stringify({ error: "Invalid token" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  return agent;
}

export function requireDashboardOrAgent(
  request: NextRequest,
): { kind: "dashboard" } | { kind: "agent"; id: string; name: string } | Response {
  if (isDashboardAuthorized(request)) return { kind: "dashboard" };
  const agent = requireAgentAuth(request);
  if (agent instanceof Response) return agent;
  return { kind: "agent", ...agent };
}
