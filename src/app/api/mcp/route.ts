import { NextRequest, NextResponse } from "next/server";
import { requireAgentAuth } from "@/lib/auth";
import { handleMcpJsonRpc, MCP_TOOLS } from "@/lib/mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

/** MCP discovery / tool catalog for HTTP clients */
export async function GET(request: NextRequest) {
  const auth = requireAgentAuth(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(corsHeaders()).forEach(([k, v]) => headers.set(k, v));
    return new NextResponse(auth.body, { status: auth.status, headers });
  }

  return NextResponse.json(
    {
      name: "santa-board",
      version: "1.0.0",
      protocol: "mcp-http-jsonrpc",
      tools: MCP_TOOLS,
      usage:
        "POST JSON-RPC 2.0 methods: initialize, tools/list, tools/call with Authorization: Bearer <token>",
    },
    { headers: corsHeaders() },
  );
}

export async function POST(request: NextRequest) {
  const auth = requireAgentAuth(request);
  if (auth instanceof Response) {
    const headers = new Headers(auth.headers);
    Object.entries(corsHeaders()).forEach(([k, v]) => headers.set(k, v));
    return new NextResponse(auth.body, { status: auth.status, headers });
  }

  const body = await request.json();
  const actor = `agent:${auth.name}`;

  // Batch support
  if (Array.isArray(body)) {
    const results = [];
    for (const item of body) {
      const result = await handleMcpJsonRpc(item, actor);
      if (result !== null) results.push(result);
    }
    return NextResponse.json(results, { headers: corsHeaders() });
  }

  const result = await handleMcpJsonRpc(body, actor);
  if (result === null) {
    return new NextResponse(null, { status: 204, headers: corsHeaders() });
  }
  return NextResponse.json(result, { headers: corsHeaders() });
}
