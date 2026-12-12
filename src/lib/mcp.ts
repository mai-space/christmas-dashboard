import { z } from "zod";
import {
  buildDailyDigest,
  createPerson,
  deletePackage,
  deletePerson,
  getPackage,
  getPersonWithStats,
  listEvents,
  listPackages,
  listPackagesForViewer,
  listPeopleWithStats,
  packagesToCsv,
  undoLastEvent,
  updatePackage,
  updatePerson,
  upsertFromEmail,
} from "./db";
import { ingestMail } from "./mail";
import { PACKAGE_STATUSES } from "./types";

const statusSchema = z.enum(PACKAGE_STATUSES);

export const MCP_TOOLS = [
  {
    name: "list_recipients",
    description:
      "List recipients with gift progress (arrived_count of gift_count), wishlist, and budget. Initial setup: recipients only, gift_count may be 0.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_recipient",
    description: "Get one recipient including wishlist, budget, and progress.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "create_recipient",
    description: "Create a recipient with optional wishlist and budget. No orders required.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        email: { type: "string" },
        color: { type: "string" },
        wishlist: { type: "string" },
        budget: { type: "number" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  {
    name: "update_recipient",
    description: "Update recipient name, email, wishlist, or budget.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        email: { type: "string" },
        color: { type: "string" },
        wishlist: { type: "string" },
        budget: { type: "number" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_recipient",
    description: "Delete a recipient. Gift assignments are cleared; gifts remain.",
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
      "List gifts with carrier, tracking_url, days_to_christmas_eve, at_risk, secrecy, and assignments. Optional viewer_person_id applies gift secrecy / hidden-gift redaction.",
    inputSchema: {
      type: "object",
      properties: { viewer_person_id: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "get_package",
    description: "Get one package/gift by id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, viewer_person_id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "upsert_package_from_email",
    description:
      "Create/update a gift from extracted mail fields. Detects carriers (DHL, DPD, Hermes, UPS, Amazon). Statuses: order_placed, package_sent, package_pickup, package_delivered.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        status: { type: "string", enum: [...PACKAGE_STATUSES] },
        tracking_number: { type: "string" },
        carrier: { type: "string" },
        retailer: { type: "string" },
        notes: { type: "string" },
        estimated_delivery: { type: "string" },
        pickup_deadline: { type: "string" },
        secret: { type: "boolean" },
        source_email_subject: { type: "string" },
        person_names: { type: "array", items: { type: "string" } },
        person_ids: { type: "array", items: { type: "string" } },
        hidden_from_recipients: {
          type: "object",
          additionalProperties: { type: "boolean" },
          description: "Map of person_id → hide gift contents from that recipient until delivered",
        },
      },
      required: ["title", "status"],
      additionalProperties: false,
    },
  },
  {
    name: "update_package",
    description: "Update status, secrecy, pickup_deadline, assignment, or per-person hidden flags.",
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
        pickup_deadline: { type: "string" },
        secret: { type: "boolean" },
        person_ids: { type: "array", items: { type: "string" } },
        hidden_from_recipients: {
          type: "object",
          additionalProperties: { type: "boolean" },
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_package",
    description: "Delete a gift. Recipients stay.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "ingest_mail",
    description:
      "Ingest a shipping email (webhook-style). Dedupes repeated status mails via fingerprint. Extracts carrier, tracking, status, ETA/pickup deadline.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string" },
        body: { type: "string" },
        from: { type: "string" },
        message_id: { type: "string" },
        title: { type: "string" },
        status: { type: "string", enum: [...PACKAGE_STATUSES] },
        tracking_number: { type: "string" },
        carrier: { type: "string" },
        person_names: { type: "array", items: { type: "string" } },
        person_ids: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_activity",
    description: "Activity log of who/which agent changed what. Optional package_id filter.",
    inputSchema: {
      type: "object",
      properties: { package_id: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "undo_last_change",
    description: "Undo the last reversible package change (optionally scoped to package_id).",
    inputSchema: {
      type: "object",
      properties: { package_id: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "export_packages_csv",
    description: "Export all gifts as CSV text.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "daily_digest",
    description: "Build the Santa daily digest text (progress, at-risk, pickups).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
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
        wishlist: { type: "string" },
        budget: { type: "number" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
] as const;

function textResult(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function errorResult(message: string) {
  return { isError: true, content: [{ type: "text", text: message }] };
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
            wishlist: z.string().optional(),
            budget: z.number().optional(),
          })
          .parse(args);
        return textResult(getPersonWithStats(createPerson(parsed).id));
      }
      case "update_recipient": {
        const parsed = z
          .object({
            id: z.string(),
            name: z.string().optional(),
            email: z.string().optional().nullable(),
            color: z.string().optional(),
            wishlist: z.string().optional().nullable(),
            budget: z.number().optional().nullable(),
          })
          .parse(args);
        const { id, ...rest } = parsed;
        if (!updatePerson(id, rest)) return errorResult(`Recipient not found: ${id}`);
        return textResult(getPersonWithStats(id));
      }
      case "delete_recipient": {
        const id = z.string().parse(args.id);
        if (!deletePerson(id)) return errorResult(`Recipient not found: ${id}`);
        return textResult({ deleted: true, id });
      }
      case "list_packages": {
        const viewer = typeof args.viewer_person_id === "string" ? args.viewer_person_id : null;
        return textResult(viewer ? listPackagesForViewer(viewer) : listPackages());
      }
      case "get_package": {
        const id = z.string().parse(args.id);
        const pkg = getPackage(id);
        if (!pkg) return errorResult(`Package not found: ${id}`);
        const viewer = typeof args.viewer_person_id === "string" ? args.viewer_person_id : null;
        if (!viewer) return textResult(pkg);
        const { redactForViewer } = await import("./db");
        return textResult(redactForViewer(pkg, viewer));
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
            pickup_deadline: z.string().optional().nullable(),
            secret: z.boolean().optional(),
            source_email_subject: z.string().optional().nullable(),
            person_names: z.array(z.string()).optional(),
            person_ids: z.array(z.string()).optional(),
            hidden_from_recipients: z.record(z.boolean()).optional(),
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
            pickup_deadline: z.string().optional().nullable(),
            secret: z.boolean().optional(),
            person_ids: z.array(z.string()).optional(),
            hidden_from_recipients: z.record(z.boolean()).optional(),
          })
          .parse(args);
        const { id, ...rest } = parsed;
        const updated = updatePackage(id, { ...rest, actor });
        if (!updated) return errorResult(`Package not found: ${id}`);
        return textResult(updated);
      }
      case "delete_package": {
        const id = z.string().parse(args.id);
        if (!deletePackage(id)) return errorResult(`Package not found: ${id}`);
        return textResult({ deleted: true, id });
      }
      case "ingest_mail": {
        const result = ingestMail({ ...(args as object), actor });
        return textResult(result);
      }
      case "list_activity":
        return textResult(listEvents(typeof args.package_id === "string" ? args.package_id : undefined));
      case "undo_last_change": {
        const restored = undoLastEvent(
          typeof args.package_id === "string" ? args.package_id : undefined,
        );
        if (!restored) return errorResult("Nothing to undo");
        return textResult(restored);
      }
      case "export_packages_csv":
        return textResult({ csv: packagesToCsv(listPackages()) });
      case "daily_digest":
        return textResult({ digest: buildDailyDigest() });
      default:
        return errorResult(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return errorResult(error instanceof Error ? error.message : "Tool call failed");
  }
}

export async function handleMcpJsonRpc(body: unknown, actor: string): Promise<unknown> {
  const req = body as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };
  const id = req.id ?? null;
  if (req.jsonrpc !== "2.0" || !req.method) {
    return { jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid Request" } };
  }
  if (req.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "santa-board", version: "1.1.0" },
      },
    };
  }
  if (req.method === "notifications/initialized" || req.method === "initialized") return null;
  if (req.method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  if (req.method === "tools/call") {
    const params = req.params ?? {};
    const result = await callMcpTool(String(params.name ?? ""), (params.arguments as Record<string, unknown>) ?? {}, actor);
    return { jsonrpc: "2.0", id, result };
  }
  if (req.method === "ping") return { jsonrpc: "2.0", id, result: {} };
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${req.method}` } };
}
