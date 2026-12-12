import { z } from "zod";
import {
  createPerson,
  deletePackage,
  deletePerson,
  getPackage,
  getPersonWithStats,
  listPackages,
  listPeopleWithStats,
  updatePackage,
  updatePerson,
  upsertFromEmail,
} from "./db";
import { PACKAGE_STATUSES } from "./types";

const statusSchema = z.enum(PACKAGE_STATUSES);

export const MCP_TOOLS = [
  {
    name: "list_recipients",
    description:
      "List present recipients. Initial setup uses recipients only — gift_count is 0 until orders exist. Call this (and create_recipient) before creating any packages.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_recipient",
    description: "Get one recipient by id, including gift_count (may be 0).",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "create_recipient",
    description:
      "Create a present recipient during initial setup. No orders/packages are required. Assign gifts later with update_package person_ids or upsert_package_from_email.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        email: { type: "string" },
        color: { type: "string", description: "Optional hex color for the UI chip" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  {
    name: "update_recipient",
    description: "Update a recipient's name, email, or color. Does not require any assigned gifts.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        email: { type: "string" },
        color: { type: "string" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_recipient",
    description:
      "Delete a recipient. Their gift assignments are removed; gifts themselves remain on the board.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "list_packages",
    description:
      "List all gifts/packages on Santa Board with status and assigned recipients (may be empty).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_package",
    description: "Get one package/gift by id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "upsert_package_from_email",
    description:
      "Extracted package info from an email: creates or updates by tracking number. Statuses: order_placed, package_sent, package_pickup, package_delivered. person_ids / person_names assign existing or new recipients afterward.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short package / order title" },
        status: {
          type: "string",
          enum: [...PACKAGE_STATUSES],
        },
        tracking_number: { type: "string" },
        carrier: { type: "string" },
        retailer: { type: "string" },
        notes: { type: "string" },
        estimated_delivery: { type: "string" },
        source_email_subject: { type: "string" },
        person_names: {
          type: "array",
          items: { type: "string" },
          description: "Recipient names mentioned in the mail; created if missing",
        },
        person_ids: {
          type: "array",
          items: { type: "string" },
          description: "Existing recipient ids to assign (recipients can be created first with create_recipient)",
        },
      },
      required: ["title", "status"],
      additionalProperties: false,
    },
  },
  {
    name: "update_package",
    description:
      "Update package status, details, or assignment via person_ids (one or more recipients; omit or pass [] to leave unassigned).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        title: { type: "string" },
        status: { type: "string", enum: [...PACKAGE_STATUSES] },
        tracking_number: { type: "string" },
        carrier: { type: "string" },
        retailer: { type: "string" },
        notes: { type: "string" },
        estimated_delivery: { type: "string" },
        person_ids: { type: "array", items: { type: "string" } },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_package",
    description: "Delete a package by id. Recipients are not deleted.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  // Aliases kept for agents that still say "people"
  {
    name: "list_people",
    description: "Alias of list_recipients.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "create_person",
    description: "Alias of create_recipient.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        email: { type: "string" },
        color: { type: "string" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
] as const;

function textResult(data: unknown) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text", text: message }],
  };
}

export async function callMcpTool(
  name: string,
  args: Record<string, unknown>,
  actor: string,
): Promise<{ content: Array<{ type: string; text: string }>; isError?: boolean }> {
  try {
    switch (name) {
      case "list_recipients":
      case "list_people":
        return textResult(listPeopleWithStats());
      case "get_recipient": {
        const id = z.string().parse(args.id);
        const person = getPersonWithStats(id);
        if (!person) return errorResult(`Recipient not found: ${id}`);
        return textResult(person);
      }
      case "create_recipient":
      case "create_person": {
        const parsed = z
          .object({
            name: z.string().min(1),
            email: z.string().optional(),
            color: z.string().optional(),
          })
          .parse(args);
        const created = createPerson(parsed);
        return textResult(getPersonWithStats(created.id));
      }
      case "update_recipient": {
        const parsed = z
          .object({
            id: z.string(),
            name: z.string().optional(),
            email: z.string().optional().nullable(),
            color: z.string().optional(),
          })
          .parse(args);
        const { id, ...rest } = parsed;
        const updated = updatePerson(id, rest);
        if (!updated) return errorResult(`Recipient not found: ${id}`);
        return textResult(getPersonWithStats(id));
      }
      case "delete_recipient": {
        const id = z.string().parse(args.id);
        const ok = deletePerson(id);
        if (!ok) return errorResult(`Recipient not found: ${id}`);
        return textResult({ deleted: true, id });
      }
      case "list_packages":
        return textResult(listPackages());
      case "get_package": {
        const id = z.string().parse(args.id);
        const pkg = getPackage(id);
        if (!pkg) return errorResult(`Package not found: ${id}`);
        return textResult(pkg);
      }
      case "upsert_package_from_email": {
        const parsed = z
          .object({
            title: z.string().min(1),
            status: statusSchema,
            tracking_number: z.string().optional().nullable(),
            carrier: z.string().optional().nullable(),
            retailer: z.string().optional().nullable(),
            notes: z.string().optional().nullable(),
            estimated_delivery: z.string().optional().nullable(),
            source_email_subject: z.string().optional().nullable(),
            person_names: z.array(z.string()).optional(),
            person_ids: z.array(z.string()).optional(),
          })
          .parse(args);
        return textResult(upsertFromEmail({ ...parsed, actor }));
      }
      case "update_package": {
        const parsed = z
          .object({
            id: z.string(),
            title: z.string().optional(),
            status: statusSchema.optional(),
            tracking_number: z.string().optional().nullable(),
            carrier: z.string().optional().nullable(),
            retailer: z.string().optional().nullable(),
            notes: z.string().optional().nullable(),
            estimated_delivery: z.string().optional().nullable(),
            person_ids: z.array(z.string()).optional(),
          })
          .parse(args);
        const { id, ...rest } = parsed;
        const updated = updatePackage(id, { ...rest, actor });
        if (!updated) return errorResult(`Package not found: ${id}`);
        return textResult(updated);
      }
      case "delete_package": {
        const id = z.string().parse(args.id);
        const ok = deletePackage(id);
        if (!ok) return errorResult(`Package not found: ${id}`);
        return textResult({ deleted: true, id });
      }
      default:
        return errorResult(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tool call failed";
    return errorResult(message);
  }
}

export async function handleMcpJsonRpc(
  body: unknown,
  actor: string,
): Promise<unknown> {
  const req = body as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };

  const id = req.id ?? null;

  if (req.jsonrpc !== "2.0" || !req.method) {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid Request" },
    };
  }

  if (req.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "santa-board", version: "1.0.0" },
      },
    };
  }

  if (req.method === "notifications/initialized" || req.method === "initialized") {
    return null;
  }

  if (req.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    };
  }

  if (req.method === "tools/call") {
    const params = req.params ?? {};
    const name = String(params.name ?? "");
    const args = (params.arguments as Record<string, unknown>) ?? {};
    const result = await callMcpTool(name, args, actor);
    return { jsonrpc: "2.0", id, result };
  }

  if (req.method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
}
