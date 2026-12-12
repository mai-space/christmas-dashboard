import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import { detectCarrier, trackingUrl } from "./carriers";
import { daysUntilChristmasEve, isAtRisk } from "./christmas";
import { notifyStatusChange } from "./notify";
import type {
  Package,
  PackageEvent,
  PackagePersonLink,
  PackageStatus,
  PackageWithPeople,
  Person,
  PersonWithStats,
} from "./types";
import { PACKAGE_STATUSES } from "./types";

const PERSON_COLORS = [
  "#c45c4a",
  "#2f6f5e",
  "#b0892e",
  "#3d5a80",
  "#8b5e3c",
  "#5c4d7a",
  "#1f6f8b",
  "#7a3e3e",
];

function resolveDbPath(): string {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  return path.join(process.cwd(), "data", "advent.db");
}

const globalForDb = globalThis as unknown as { __adventDb?: Database.Database };

function openDb(): Database.Database {
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}

export function getDb(): Database.Database {
  if (!globalForDb.__adventDb) {
    globalForDb.__adventDb = openDb();
  }
  return globalForDb.__adventDb;
}

function columnExists(db: Database.Database, table: string, column: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === column);
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      color TEXT NOT NULL,
      wishlist TEXT,
      budget REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      tracking_number TEXT,
      carrier TEXT,
      status TEXT NOT NULL CHECK (status IN ('order_placed','package_sent','package_pickup','package_delivered')),
      retailer TEXT,
      notes TEXT,
      estimated_delivery TEXT,
      pickup_deadline TEXT,
      secret INTEGER NOT NULL DEFAULT 1,
      source_email_subject TEXT,
      mail_fingerprint TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS package_people (
      package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
      person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
      hidden_from_recipient INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (package_id, person_id)
    );

    CREATE TABLE IF NOT EXISTS auth_tokens (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_used_at TEXT
    );

    CREATE TABLE IF NOT EXISTS package_events (
      id TEXT PRIMARY KEY,
      package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
      status TEXT,
      message TEXT NOT NULL,
      actor TEXT NOT NULL,
      before_json TEXT,
      after_json TEXT,
      undone INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mail_ingest (
      id TEXT PRIMARY KEY,
      fingerprint TEXT NOT NULL UNIQUE,
      subject TEXT,
      package_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_packages_status ON packages(status);
    CREATE INDEX IF NOT EXISTS idx_package_events_package ON package_events(package_id);
    CREATE INDEX IF NOT EXISTS idx_mail_fingerprint ON mail_ingest(fingerprint);
  `);

  const alters: Array<[string, string, string]> = [
    ["people", "wishlist", "TEXT"],
    ["people", "budget", "REAL"],
    ["packages", "pickup_deadline", "TEXT"],
    ["packages", "secret", "INTEGER NOT NULL DEFAULT 1"],
    ["packages", "mail_fingerprint", "TEXT"],
    ["package_people", "hidden_from_recipient", "INTEGER NOT NULL DEFAULT 0"],
    ["package_events", "before_json", "TEXT"],
    ["package_events", "after_json", "TEXT"],
    ["package_events", "undone", "INTEGER NOT NULL DEFAULT 0"],
  ];
  for (const [table, col, type] of alters) {
    if (!columnExists(db, table, col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
    }
  }
}

function mapPerson(row: Record<string, unknown>): Person {
  return {
    id: String(row.id),
    name: String(row.name),
    email: (row.email as string) ?? null,
    color: String(row.color),
    wishlist: (row.wishlist as string) ?? null,
    budget: row.budget == null ? null : Number(row.budget),
    created_at: String(row.created_at),
  };
}

function enrichPackage(pkg: Package, assignments: PackagePersonLink[]): PackageWithPeople {
  const people = assignments.map((a) => a.person!).filter(Boolean);
  return {
    ...pkg,
    secret: Boolean(pkg.secret),
    people,
    assignments,
    tracking_url: trackingUrl(pkg.carrier, pkg.tracking_number),
    days_to_christmas_eve: daysUntilChristmasEve(),
    at_risk: isAtRisk({
      status: pkg.status,
      estimated_delivery: pkg.estimated_delivery,
      pickup_deadline: pkg.pickup_deadline,
    }),
  };
}

function mapPackageRow(row: Record<string, unknown>): Package {
  return {
    id: String(row.id),
    title: String(row.title),
    tracking_number: (row.tracking_number as string) ?? null,
    carrier: (row.carrier as string) ?? null,
    status: row.status as PackageStatus,
    retailer: (row.retailer as string) ?? null,
    notes: (row.notes as string) ?? null,
    estimated_delivery: (row.estimated_delivery as string) ?? null,
    pickup_deadline: (row.pickup_deadline as string) ?? null,
    secret: Boolean(row.secret ?? 1),
    source_email_subject: (row.source_email_subject as string) ?? null,
    mail_fingerprint: (row.mail_fingerprint as string) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function listPeople(): Person[] {
  return (getDb().prepare("SELECT * FROM people ORDER BY name COLLATE NOCASE").all() as Record<
    string,
    unknown
  >[]).map(mapPerson);
}

export function listPeopleWithStats(): PersonWithStats[] {
  const rows = getDb()
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM package_people pp WHERE pp.person_id = p.id) AS gift_count,
        (SELECT COUNT(*) FROM package_people pp
          INNER JOIN packages pkg ON pkg.id = pp.package_id
          WHERE pp.person_id = p.id AND pkg.status = 'package_delivered') AS arrived_count
       FROM people p
       ORDER BY p.name COLLATE NOCASE`,
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    ...mapPerson(row),
    gift_count: Number(row.gift_count) || 0,
    arrived_count: Number(row.arrived_count) || 0,
  }));
}

export function getPerson(id: string): Person | null {
  const row = getDb().prepare("SELECT * FROM people WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPerson(row) : null;
}

export function getPersonWithStats(id: string): PersonWithStats | null {
  return listPeopleWithStats().find((p) => p.id === id) ?? null;
}

export function createPerson(input: {
  name: string;
  email?: string | null;
  color?: string;
  wishlist?: string | null;
  budget?: number | null;
}): Person {
  const id = nanoid(12);
  const color = input.color ?? PERSON_COLORS[Math.floor(Math.random() * PERSON_COLORS.length)];
  getDb()
    .prepare(
      "INSERT INTO people (id, name, email, color, wishlist, budget) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      id,
      input.name.trim(),
      input.email?.trim() || null,
      color,
      input.wishlist?.trim() || null,
      input.budget ?? null,
    );
  return getPerson(id)!;
}

export function updatePerson(
  id: string,
  input: {
    name?: string;
    email?: string | null;
    color?: string;
    wishlist?: string | null;
    budget?: number | null;
  },
): Person | null {
  const existing = getPerson(id);
  if (!existing) return null;
  getDb()
    .prepare(
      "UPDATE people SET name = ?, email = ?, color = ?, wishlist = ?, budget = ? WHERE id = ?",
    )
    .run(
      input.name?.trim() ?? existing.name,
      input.email === undefined ? existing.email : input.email?.trim() || null,
      input.color ?? existing.color,
      input.wishlist === undefined ? existing.wishlist : input.wishlist?.trim() || null,
      input.budget === undefined ? existing.budget : input.budget,
      id,
    );
  return getPerson(id);
}

export function deletePerson(id: string): boolean {
  return getDb().prepare("DELETE FROM people WHERE id = ?").run(id).changes > 0;
}

function assignmentsForPackage(packageId: string): PackagePersonLink[] {
  const rows = getDb()
    .prepare(
      `SELECT p.*, pp.hidden_from_recipient
       FROM people p
       INNER JOIN package_people pp ON pp.person_id = p.id
       WHERE pp.package_id = ?
       ORDER BY p.name COLLATE NOCASE`,
    )
    .all(packageId) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    person_id: String(row.id),
    hidden_from_recipient: Boolean(row.hidden_from_recipient),
    person: mapPerson(row),
  }));
}

function attachPeople(pkg: Package): PackageWithPeople {
  return enrichPackage(pkg, assignmentsForPackage(pkg.id));
}

export function listPackages(): PackageWithPeople[] {
  const rows = getDb()
    .prepare("SELECT * FROM packages ORDER BY updated_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((row) => attachPeople(mapPackageRow(row)));
}

export function getPackage(id: string): PackageWithPeople | null {
  const row = getDb().prepare("SELECT * FROM packages WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? attachPeople(mapPackageRow(row)) : null;
}

export function findPackageByTracking(trackingNumber: string): PackageWithPeople | null {
  const row = getDb()
    .prepare("SELECT * FROM packages WHERE tracking_number = ? COLLATE NOCASE")
    .get(trackingNumber) as Record<string, unknown> | undefined;
  return row ? attachPeople(mapPackageRow(row)) : null;
}

function setPackagePeople(
  packageId: string,
  personIds: string[],
  hiddenMap?: Record<string, boolean>,
) {
  const db = getDb();
  db.prepare("DELETE FROM package_people WHERE package_id = ?").run(packageId);
  const insert = db.prepare(
    "INSERT OR IGNORE INTO package_people (package_id, person_id, hidden_from_recipient) VALUES (?, ?, ?)",
  );
  for (const personId of personIds) {
    insert.run(packageId, personId, hiddenMap?.[personId] ? 1 : 0);
  }
}

function snapshotPackage(id: string): string {
  const pkg = getPackage(id);
  return JSON.stringify(pkg);
}

function addEvent(
  packageId: string,
  message: string,
  actor: string,
  status?: PackageStatus | null,
  beforeJson?: string | null,
  afterJson?: string | null,
) {
  getDb()
    .prepare(
      `INSERT INTO package_events
        (id, package_id, status, message, actor, before_json, after_json, undone)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    )
    .run(
      nanoid(12),
      packageId,
      status ?? null,
      message,
      actor,
      beforeJson ?? null,
      afterJson ?? null,
    );
}

export type PackageInput = {
  title: string;
  status?: PackageStatus;
  tracking_number?: string | null;
  carrier?: string | null;
  retailer?: string | null;
  notes?: string | null;
  estimated_delivery?: string | null;
  pickup_deadline?: string | null;
  secret?: boolean;
  source_email_subject?: string | null;
  mail_fingerprint?: string | null;
  person_ids?: string[];
  hidden_from_recipients?: Record<string, boolean>;
  actor?: string;
};

export function createPackage(input: PackageInput): PackageWithPeople {
  const id = nanoid(12);
  const status = input.status ?? "order_placed";
  if (!PACKAGE_STATUSES.includes(status)) throw new Error(`Invalid status: ${status}`);

  const textBlob = [input.title, input.carrier, input.retailer, input.notes, input.source_email_subject]
    .filter(Boolean)
    .join(" ");
  const carrier =
    input.carrier?.trim() ||
    detectCarrier(textBlob)?.toString() ||
    null;

  getDb()
    .prepare(
      `INSERT INTO packages
        (id, title, tracking_number, carrier, status, retailer, notes, estimated_delivery,
         pickup_deadline, secret, source_email_subject, mail_fingerprint)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.title.trim(),
      input.tracking_number?.trim() || null,
      carrier,
      status,
      input.retailer?.trim() || null,
      input.notes?.trim() || null,
      input.estimated_delivery?.trim() || null,
      input.pickup_deadline?.trim() || null,
      input.secret === false ? 0 : 1,
      input.source_email_subject?.trim() || null,
      input.mail_fingerprint?.trim() || null,
    );
  if (input.person_ids?.length) {
    setPackagePeople(id, input.person_ids, input.hidden_from_recipients);
  }
  const after = snapshotPackage(id);
  addEvent(id, `Package created with status ${status}`, input.actor ?? "dashboard", status, null, after);
  void notifyStatusChange({ title: input.title, status, actor: input.actor ?? "dashboard" });
  return getPackage(id)!;
}

export function updatePackage(
  id: string,
  input: Partial<PackageInput> & { actor?: string },
): PackageWithPeople | null {
  const existing = getPackage(id);
  if (!existing) return null;
  const before = snapshotPackage(id);

  const nextStatus = input.status ?? existing.status;
  if (!PACKAGE_STATUSES.includes(nextStatus)) throw new Error(`Invalid status: ${nextStatus}`);

  const textBlob = [
    input.title ?? existing.title,
    input.carrier ?? existing.carrier,
    input.retailer ?? existing.retailer,
    input.notes ?? existing.notes,
  ]
    .filter(Boolean)
    .join(" ");

  let carrier =
    input.carrier === undefined ? existing.carrier : input.carrier?.trim() || null;
  if (!carrier || input.carrier === undefined) {
    carrier = carrier || detectCarrier(textBlob)?.toString() || null;
  }

  getDb()
    .prepare(
      `UPDATE packages SET
        title = ?, tracking_number = ?, carrier = ?, status = ?, retailer = ?,
        notes = ?, estimated_delivery = ?, pickup_deadline = ?, secret = ?,
        source_email_subject = ?, mail_fingerprint = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(
      input.title?.trim() ?? existing.title,
      input.tracking_number === undefined
        ? existing.tracking_number
        : input.tracking_number?.trim() || null,
      carrier,
      nextStatus,
      input.retailer === undefined ? existing.retailer : input.retailer?.trim() || null,
      input.notes === undefined ? existing.notes : input.notes?.trim() || null,
      input.estimated_delivery === undefined
        ? existing.estimated_delivery
        : input.estimated_delivery?.trim() || null,
      input.pickup_deadline === undefined
        ? existing.pickup_deadline
        : input.pickup_deadline?.trim() || null,
      input.secret === undefined ? (existing.secret ? 1 : 0) : input.secret ? 1 : 0,
      input.source_email_subject === undefined
        ? existing.source_email_subject
        : input.source_email_subject?.trim() || null,
      input.mail_fingerprint === undefined
        ? existing.mail_fingerprint
        : input.mail_fingerprint?.trim() || null,
      id,
    );

  if (input.person_ids) {
    setPackagePeople(id, input.person_ids, input.hidden_from_recipients);
  } else if (input.hidden_from_recipients) {
    setPackagePeople(
      id,
      existing.people.map((p) => p.id),
      input.hidden_from_recipients,
    );
  }

  const actor = input.actor ?? "dashboard";
  const after = snapshotPackage(id);
  if (input.status && input.status !== existing.status) {
    addEvent(id, `Status changed to ${input.status}`, actor, input.status, before, after);
    void notifyStatusChange({ title: existing.title, status: input.status, actor });
  } else {
    addEvent(id, "Package updated", actor, nextStatus, before, after);
  }

  return getPackage(id);
}

export function deletePackage(id: string): boolean {
  return getDb().prepare("DELETE FROM packages WHERE id = ?").run(id).changes > 0;
}

export function listEvents(packageId?: string): PackageEvent[] {
  if (packageId) {
    return getDb()
      .prepare(
        "SELECT * FROM package_events WHERE package_id = ? ORDER BY created_at DESC, rowid DESC",
      )
      .all(packageId) as PackageEvent[];
  }
  return getDb()
    .prepare("SELECT * FROM package_events ORDER BY created_at DESC, rowid DESC LIMIT 100")
    .all() as PackageEvent[];
}

export function undoLastEvent(packageId?: string): PackageWithPeople | null {
  const row = packageId
    ? (getDb()
        .prepare(
          `SELECT * FROM package_events
           WHERE package_id = ? AND undone = 0 AND before_json IS NOT NULL
           ORDER BY created_at DESC, rowid DESC LIMIT 1`,
        )
        .get(packageId) as PackageEvent | undefined)
    : (getDb()
        .prepare(
          `SELECT * FROM package_events
           WHERE undone = 0 AND before_json IS NOT NULL
           ORDER BY created_at DESC, rowid DESC LIMIT 1`,
        )
        .get() as PackageEvent | undefined);

  if (!row?.before_json) return null;
  const snap = JSON.parse(row.before_json) as PackageWithPeople;
  const personIds = snap.people?.map((p) => p.id) ?? [];
  const hidden: Record<string, boolean> = {};
  for (const a of snap.assignments ?? []) {
    hidden[a.person_id] = a.hidden_from_recipient;
  }

  updatePackage(snap.id, {
    title: snap.title,
    status: snap.status,
    tracking_number: snap.tracking_number,
    carrier: snap.carrier,
    retailer: snap.retailer,
    notes: snap.notes,
    estimated_delivery: snap.estimated_delivery,
    pickup_deadline: snap.pickup_deadline,
    secret: snap.secret,
    source_email_subject: snap.source_email_subject,
    person_ids: personIds,
    hidden_from_recipients: hidden,
    actor: "undo",
  });

  getDb().prepare("UPDATE package_events SET undone = 1 WHERE id = ?").run(row.id);
  return getPackage(snap.id);
}

export function upsertFromEmail(input: {
  title: string;
  status: PackageStatus;
  tracking_number?: string | null;
  carrier?: string | null;
  retailer?: string | null;
  notes?: string | null;
  estimated_delivery?: string | null;
  pickup_deadline?: string | null;
  secret?: boolean;
  source_email_subject?: string | null;
  mail_fingerprint?: string | null;
  person_names?: string[];
  person_ids?: string[];
  hidden_from_recipients?: Record<string, boolean>;
  actor?: string;
}): PackageWithPeople {
  const actor = input.actor ?? "agent";
  let personIds = [...(input.person_ids ?? [])];
  const blob = [input.title, input.carrier, input.retailer, input.notes, input.source_email_subject]
    .filter(Boolean)
    .join(" ");
  const carrier = input.carrier || detectCarrier(blob)?.toString() || null;

  if (input.person_names?.length) {
    const existing = listPeople();
    for (const name of input.person_names) {
      const match = existing.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
      if (match) {
        if (!personIds.includes(match.id)) personIds.push(match.id);
      } else {
        personIds.push(createPerson({ name }).id);
      }
    }
  }
  personIds = [...new Set(personIds)];

  if (input.tracking_number) {
    const found = findPackageByTracking(input.tracking_number);
    if (found) {
      const mergedPeople = [...new Set([...found.people.map((p) => p.id), ...personIds])];
      return updatePackage(found.id, {
        title: input.title || found.title,
        status: input.status,
        carrier: carrier ?? found.carrier,
        retailer: input.retailer ?? found.retailer,
        notes: input.notes ?? found.notes,
        estimated_delivery: input.estimated_delivery ?? found.estimated_delivery,
        pickup_deadline: input.pickup_deadline ?? found.pickup_deadline,
        secret: input.secret ?? found.secret,
        source_email_subject: input.source_email_subject ?? found.source_email_subject,
        mail_fingerprint: input.mail_fingerprint ?? found.mail_fingerprint,
        person_ids: mergedPeople,
        hidden_from_recipients: input.hidden_from_recipients,
        actor,
      })!;
    }
  }

  return createPackage({
    ...input,
    carrier,
    person_ids: personIds,
    actor,
  });
}

/** Apply gift secrecy / per-person visibility for a viewer. */
export function redactForViewer(
  pkg: PackageWithPeople,
  viewerPersonId: string | null,
): PackageWithPeople {
  if (!viewerPersonId) return pkg;
  const assignment = pkg.assignments.find((a) => a.person_id === viewerPersonId);
  if (!assignment) {
    // Not assigned to this viewer — hide entirely by marking redacted empty? Keep visible to household managers only.
    return pkg;
  }
  const hideContents =
    (pkg.secret || assignment.hidden_from_recipient) && pkg.status !== "package_delivered";
  if (!hideContents) return { ...pkg, redacted: false };

  return {
    ...pkg,
    title: "🎁 Secret gift",
    retailer: null,
    notes: null,
    tracking_number: null,
    tracking_url: null,
    carrier: pkg.carrier,
    redacted: true,
  };
}

export function listPackagesForViewer(viewerPersonId: string | null): PackageWithPeople[] {
  return listPackages()
    .filter((pkg) => {
      if (!viewerPersonId) return true;
      return pkg.people.some((p) => p.id === viewerPersonId);
    })
    .map((pkg) => redactForViewer(pkg, viewerPersonId));
}

export function mailFingerprint(parts: {
  message_id?: string | null;
  subject?: string | null;
  body?: string | null;
  tracking_number?: string | null;
  status?: string | null;
}): string {
  const raw =
    parts.message_id?.trim() ||
    [parts.subject, parts.tracking_number, parts.status, (parts.body ?? "").slice(0, 500)]
      .filter(Boolean)
      .join("|");
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function findMailIngest(fingerprint: string) {
  return getDb()
    .prepare("SELECT * FROM mail_ingest WHERE fingerprint = ?")
    .get(fingerprint) as { id: string; fingerprint: string; package_id: string | null } | undefined;
}

export function recordMailIngest(fingerprint: string, subject: string | null, packageId: string | null) {
  getDb()
    .prepare("INSERT INTO mail_ingest (id, fingerprint, subject, package_id) VALUES (?, ?, ?, ?)")
    .run(nanoid(12), fingerprint, subject, packageId);
}

export function createAuthToken(name: string): {
  token: string;
  record: { id: string; name: string; token_prefix: string; created_at: string };
} {
  const id = nanoid(12);
  const secret = `adv_${nanoid(32)}`;
  const tokenHash = hashToken(secret);
  const prefix = secret.slice(0, 10);
  getDb()
    .prepare("INSERT INTO auth_tokens (id, name, token_hash, token_prefix) VALUES (?, ?, ?, ?)")
    .run(id, name.trim(), tokenHash, prefix);
  const record = getDb()
    .prepare("SELECT id, name, token_prefix, created_at FROM auth_tokens WHERE id = ?")
    .get(id) as { id: string; name: string; token_prefix: string; created_at: string };
  return { token: secret, record };
}

export function listAuthTokens() {
  return getDb()
    .prepare(
      "SELECT id, name, token_prefix, created_at, last_used_at FROM auth_tokens ORDER BY created_at DESC",
    )
    .all() as Array<{
    id: string;
    name: string;
    token_prefix: string;
    created_at: string;
    last_used_at: string | null;
  }>;
}

export function deleteAuthToken(id: string): boolean {
  return getDb().prepare("DELETE FROM auth_tokens WHERE id = ?").run(id).changes > 0;
}

export function verifyAuthToken(token: string): { id: string; name: string } | null {
  if (!token) return null;
  const row = getDb()
    .prepare("SELECT id, name FROM auth_tokens WHERE token_hash = ?")
    .get(hashToken(token)) as { id: string; name: string } | undefined;
  if (!row) return null;
  getDb()
    .prepare("UPDATE auth_tokens SET last_used_at = datetime('now') WHERE id = ?")
    .run(row.id);
  return row;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function getSetting(key: string, fallback = ""): string {
  const row = getDb().prepare("SELECT value FROM app_settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .run(key, value);
}

export function buildDailyDigest(): string {
  const pkgs = listPackages();
  const people = listPeopleWithStats();
  const days = daysUntilChristmasEve();
  const lines = [
    `🎅 Santa Board daily digest`,
    `Days until Christmas Eve: ${days}`,
    `Recipients: ${people.length}`,
    `Gifts: ${pkgs.length}`,
    "",
  ];
  for (const p of people) {
    lines.push(`• ${p.name}: ${p.arrived_count} of ${p.gift_count} arrived`);
  }
  lines.push("");
  const atRisk = pkgs.filter((p) => p.at_risk);
  if (atRisk.length) {
    lines.push("At risk:");
    for (const p of atRisk) lines.push(`  ⚠ ${p.title} (${p.status}) ETA ${p.estimated_delivery ?? "—"}`);
  }
  const pickups = pkgs.filter((p) => p.status === "package_pickup");
  if (pickups.length) {
    lines.push("Pickup:");
    for (const p of pickups) {
      lines.push(`  📦 ${p.title} deadline ${p.pickup_deadline ?? "—"}`);
    }
  }
  return lines.join("\n");
}

export function packagesToCsv(packages: PackageWithPeople[]): string {
  const header = [
    "id",
    "title",
    "status",
    "carrier",
    "tracking_number",
    "tracking_url",
    "retailer",
    "estimated_delivery",
    "pickup_deadline",
    "secret",
    "at_risk",
    "people",
    "notes",
  ];
  const rows = packages.map((p) =>
    [
      p.id,
      p.title,
      p.status,
      p.carrier ?? "",
      p.tracking_number ?? "",
      p.tracking_url ?? "",
      p.retailer ?? "",
      p.estimated_delivery ?? "",
      p.pickup_deadline ?? "",
      p.secret ? "1" : "0",
      p.at_risk ? "1" : "0",
      p.people.map((x) => x.name).join(";"),
      (p.notes ?? "").replace(/\n/g, " "),
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function packagesToIcs(packages: PackageWithPeople[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const events = packages
    .filter((p) => p.estimated_delivery || p.pickup_deadline)
    .map((p) => {
      const day = (p.pickup_deadline || p.estimated_delivery || "").replace(/-/g, "").slice(0, 8);
      const summary = p.status === "package_pickup" ? `Pickup: ${p.title}` : `Delivery: ${p.title}`;
      return [
        "BEGIN:VEVENT",
        `UID:${p.id}@santa-board`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${day}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:Status ${p.status}${p.tracking_url ? `\\n${p.tracking_url}` : ""}`,
        "END:VEVENT",
      ].join("\r\n");
    });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Santa Board//EN", ...events, "END:VCALENDAR"].join(
    "\r\n",
  );
}

export function getDashboardStats() {
  const byStatus = getDb()
    .prepare("SELECT status, COUNT(*) as count FROM packages GROUP BY status")
    .all() as Array<{ status: PackageStatus; count: number }>;
  const people = getDb().prepare("SELECT COUNT(*) as count FROM people").get() as { count: number };
  const packages = getDb().prepare("SELECT COUNT(*) as count FROM packages").get() as {
    count: number;
  };
  return { byStatus, people: people.count, packages: packages.count, days_to_christmas_eve: daysUntilChristmasEve() };
}
