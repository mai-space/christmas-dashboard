import { detectCarrier, extractTrackingNumber } from "./carriers";
import {
  findMailIngest,
  getPackage,
  mailFingerprint,
  recordMailIngest,
  upsertFromEmail,
} from "./db";
import { PACKAGE_STATUSES, type PackageStatus, type PackageWithPeople } from "./types";

function detectStatus(text: string): PackageStatus {
  const t = text.toLowerCase();
  if (/zugestellt|delivered|unter dem baum|successfully delivered/.test(t)) return "package_delivered";
  if (/abhol|packstation|pickup|abholbereit|ready for collection|filiale/.test(t)) return "package_pickup";
  if (/unterwegs|shipped|versandt|dispatched|on the way|in transit|sendung/.test(t)) return "package_sent";
  if (/bestell|order(ed)?|confirmation|aufgegeben/.test(t)) return "order_placed";
  return "package_sent";
}

function extractEta(text: string): string | null {
  const m = text.match(/(?:eta|ankunft|lieferung|delivery)[^\d]{0,20}(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})/i);
  if (!m) return null;
  const raw = m[1];
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parts = raw.split(/[./]/);
  if (parts.length === 3) {
    const [d, mo, y] = parts;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return null;
}

function extractPickupDeadline(text: string): string | null {
  const m = text.match(
    /(?:abholfrist|pickup\s*(?:by|until|deadline)|bitte bis)[^\d]{0,20}(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})/i,
  );
  if (!m) return extractEta(text);
  const raw = m[1];
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parts = raw.split(/[./]/);
  if (parts.length === 3) {
    const [d, mo, y] = parts;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return null;
}

export type IngestMailInput = {
  subject?: string | null;
  body?: string | null;
  from?: string | null;
  message_id?: string | null;
  title?: string | null;
  status?: PackageStatus | null;
  tracking_number?: string | null;
  carrier?: string | null;
  person_names?: string[];
  person_ids?: string[];
  actor?: string;
};

export function ingestMail(input: IngestMailInput): {
  duplicate: boolean;
  package: PackageWithPeople | null;
} {
  const subject = input.subject?.trim() || "";
  const body = input.body?.trim() || "";
  const text = `${subject}\n${body}`;
  const status =
    input.status && PACKAGE_STATUSES.includes(input.status)
      ? input.status
      : detectStatus(text);
  const tracking = input.tracking_number || extractTrackingNumber(text);
  const carrier = input.carrier || detectCarrier(text)?.toString() || null;
  const fingerprint = mailFingerprint({
    message_id: input.message_id,
    subject,
    body,
    tracking_number: tracking,
    status,
  });

  const existing = findMailIngest(fingerprint);
  if (existing) {
    return {
      duplicate: true,
      package: existing.package_id ? getPackage(existing.package_id) : null,
    };
  }

  const title =
    input.title?.trim() ||
    subject.replace(/^(re:|fw:|aw:)\s*/i, "").slice(0, 120) ||
    "Gift from mail";

  const pkg = upsertFromEmail({
    title,
    status,
    tracking_number: tracking,
    carrier,
    notes: body.slice(0, 2000) || null,
    estimated_delivery: extractEta(text),
    pickup_deadline: status === "package_pickup" ? extractPickupDeadline(text) : null,
    source_email_subject: subject || null,
    mail_fingerprint: fingerprint,
    person_names: input.person_names,
    person_ids: input.person_ids,
    actor: input.actor ?? "mail-ingest",
  });

  recordMailIngest(fingerprint, subject || null, pkg.id);
  return { duplicate: false, package: pkg };
}

/** Optional IMAP poll when IMAP_HOST / IMAP_USER / IMAP_PASS are set. */
export async function pollImapIfConfigured(): Promise<{ polled: boolean; ingested: number; skipped: number; error?: string }> {
  const host = process.env.IMAP_HOST?.trim();
  const user = process.env.IMAP_USER?.trim();
  const pass = process.env.IMAP_PASS?.trim();
  if (!host || !user || !pass) {
    return { polled: false, ingested: 0, skipped: 0 };
  }

  try {
    // Dynamic import keeps the IMAP client out of the default startup path
    const imapflow = (await import("imapflow")) as unknown as {
      ImapFlow: new (opts: {
        host: string;
        port: number;
        secure: boolean;
        auth: { user: string; pass: string };
        logger: boolean;
      }) => {
        connect: () => Promise<void>;
        getMailboxLock: (mailbox: string) => Promise<{ release: () => void }>;
        fetch: (
          query: { seen: boolean; since: Date },
          opts: { envelope: boolean; source: boolean; uid: boolean },
        ) => AsyncIterable<{
          envelope?: { subject?: string; messageId?: string };
          source?: { toString: (enc: string) => string };
          uid?: number;
        }>;
        messageFlagsAdd: (query: { uid: number }, flags: string[]) => Promise<unknown>;
        logout: () => Promise<void>;
      };
    };
    const client = new imapflow.ImapFlow({
      host,
      port: Number(process.env.IMAP_PORT || 993),
      secure: process.env.IMAP_SECURE !== "false",
      auth: { user, pass },
      logger: false,
    });
    await client.connect();
    const lock = await client.getMailboxLock(process.env.IMAP_MAILBOX || "INBOX");
    let ingested = 0;
    let skipped = 0;
    try {
      const since = new Date();
      since.setDate(since.getDate() - Number(process.env.IMAP_LOOKBACK_DAYS || 7));
      for await (const msg of client.fetch(
        { seen: false, since },
        { envelope: true, source: true, uid: true },
      )) {
        const subject = msg.envelope?.subject || "";
        const body = msg.source?.toString("utf8") || "";
        const messageId = msg.envelope?.messageId || String(msg.uid);
        const result = ingestMail({
          subject,
          body,
          message_id: messageId,
          actor: "imap",
        });
        if (result.duplicate) skipped += 1;
        else ingested += 1;
        if (msg.uid) await client.messageFlagsAdd({ uid: msg.uid }, ["\\Seen"]);
      }
    } finally {
      lock.release();
      await client.logout();
    }
    return { polled: true, ingested, skipped };
  } catch (error) {
    const message = error instanceof Error ? error.message : "IMAP failed";
    return { polled: true, ingested: 0, skipped: 0, error: message };
  }
}
