import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import type {
  Package,
  PackageEvent,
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

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      color TEXT NOT NULL,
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
      source_email_subject TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS package_people (
      package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
      person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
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
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_packages_status ON packages(status);
    CREATE INDEX IF NOT EXISTS idx_package_events_package ON package_events(package_id);
  `);
}

function mapPeople(rows: Person[]): Person[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    color: row.color,
    created_at: row.created_at,
  }));
}

export function listPeople(): Person[] {
  return mapPeople(getDb().prepare("SELECT * FROM people ORDER BY name COLLATE NOCASE").all() as Person[]);
}

/** Recipients exist independently of gifts; gift_count may be 0. */
export function listPeopleWithStats(): PersonWithStats[] {
  const rows = getDb()
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM package_people pp WHERE pp.person_id = p.id) AS gift_count
       FROM people p
       ORDER BY p.name COLLATE NOCASE`,
    )
    .all() as Array<Person & { gift_count: number }>;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    color: row.color,
    created_at: row.created_at,
    gift_count: Number(row.gift_count) || 0,
  }));
}

export function getPerson(id: string): Person | null {
  const row = getDb().prepare("SELECT * FROM people WHERE id = ?").get(id) as Person | undefined;
  return row ?? null;
}

export function getPersonWithStats(id: string): PersonWithStats | null {
  const row = getDb()
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM package_people pp WHERE pp.person_id = p.id) AS gift_count
       FROM people p WHERE p.id = ?`,
    )
    .get(id) as (Person & { gift_count: number }) | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    color: row.color,
    created_at: row.created_at,
    gift_count: Number(row.gift_count) || 0,
  };
}

export function createPerson(input: { name: string; email?: string | null; color?: string }): Person {
  const id = nanoid(12);
  const color = input.color ?? PERSON_COLORS[Math.floor(Math.random() * PERSON_COLORS.length)];
  getDb()
    .prepare("INSERT INTO people (id, name, email, color) VALUES (?, ?, ?, ?)")
    .run(id, input.name.trim(), input.email?.trim() || null, color);
  return getPerson(id)!;
}

export function updatePerson(
  id: string,
  input: { name?: string; email?: string | null; color?: string },
): Person | null {
  const existing = getPerson(id);
  if (!existing) return null;
  getDb()
    .prepare("UPDATE people SET name = ?, email = ?, color = ? WHERE id = ?")
    .run(
      input.name?.trim() ?? existing.name,
      input.email === undefined ? existing.email : input.email?.trim() || null,
      input.color ?? existing.color,
      id,
    );
  return getPerson(id);
}

export function deletePerson(id: string): boolean {
  const result = getDb().prepare("DELETE FROM people WHERE id = ?").run(id);
  return result.changes > 0;
}

function peopleForPackage(packageId: string): Person[] {
  return mapPeople(
    getDb()
      .prepare(
        `SELECT p.* FROM people p
         INNER JOIN package_people pp ON pp.person_id = p.id
         WHERE pp.package_id = ?
         ORDER BY p.name COLLATE NOCASE`,
      )
      .all(packageId) as Person[],
  );
}

function attachPeople(pkg: Package): PackageWithPeople {
  return { ...pkg, people: peopleForPackage(pkg.id) };
}

export function listPackages(): PackageWithPeople[] {
  const rows = getDb()
    .prepare("SELECT * FROM packages ORDER BY updated_at DESC")
    .all() as Package[];
  return rows.map(attachPeople);
}

export function getPackage(id: string): PackageWithPeople | null {
  const row = getDb().prepare("SELECT * FROM packages WHERE id = ?").get(id) as Package | undefined;
  return row ? attachPeople(row) : null;
}

export function findPackageByTracking(trackingNumber: string): PackageWithPeople | null {
  const row = getDb()
    .prepare("SELECT * FROM packages WHERE tracking_number = ? COLLATE NOCASE")
    .get(trackingNumber) as Package | undefined;
  return row ? attachPeople(row) : null;
}

function setPackagePeople(packageId: string, personIds: string[]) {
  const db = getDb();
  db.prepare("DELETE FROM package_people WHERE package_id = ?").run(packageId);
  const insert = db.prepare(
    "INSERT OR IGNORE INTO package_people (package_id, person_id) VALUES (?, ?)",
  );
  for (const personId of personIds) {
    insert.run(packageId, personId);
  }
}

function addEvent(packageId: string, message: string, actor: string, status?: PackageStatus | null) {
  getDb()
    .prepare(
      "INSERT INTO package_events (id, package_id, status, message, actor) VALUES (?, ?, ?, ?, ?)",
    )
    .run(nanoid(12), packageId, status ?? null, message, actor);
}

export function createPackage(input: {
  title: string;
  status?: PackageStatus;
  tracking_number?: string | null;
  carrier?: string | null;
  retailer?: string | null;
  notes?: string | null;
  estimated_delivery?: string | null;
  source_email_subject?: string | null;
  person_ids?: string[];
  actor?: string;
}): PackageWithPeople {
  const id = nanoid(12);
  const status = input.status ?? "order_placed";
  if (!PACKAGE_STATUSES.includes(status)) {
    throw new Error(`Invalid status: ${status}`);
  }
  getDb()
    .prepare(
      `INSERT INTO packages
        (id, title, tracking_number, carrier, status, retailer, notes, estimated_delivery, source_email_subject)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.title.trim(),
      input.tracking_number?.trim() || null,
      input.carrier?.trim() || null,
      status,
      input.retailer?.trim() || null,
      input.notes?.trim() || null,
      input.estimated_delivery?.trim() || null,
      input.source_email_subject?.trim() || null,
    );
  if (input.person_ids?.length) setPackagePeople(id, input.person_ids);
  addEvent(id, `Package created with status ${status}`, input.actor ?? "dashboard", status);
  return getPackage(id)!;
}

export function updatePackage(
  id: string,
  input: {
    title?: string;
    status?: PackageStatus;
    tracking_number?: string | null;
    carrier?: string | null;
    retailer?: string | null;
    notes?: string | null;
    estimated_delivery?: string | null;
    source_email_subject?: string | null;
    person_ids?: string[];
    actor?: string;
  },
): PackageWithPeople | null {
  const existing = getPackage(id);
  if (!existing) return null;

  const nextStatus = input.status ?? existing.status;
  if (!PACKAGE_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid status: ${nextStatus}`);
  }

  getDb()
    .prepare(
      `UPDATE packages SET
        title = ?, tracking_number = ?, carrier = ?, status = ?, retailer = ?,
        notes = ?, estimated_delivery = ?, source_email_subject = ?,
        updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(
      input.title?.trim() ?? existing.title,
      input.tracking_number === undefined
        ? existing.tracking_number
        : input.tracking_number?.trim() || null,
      input.carrier === undefined ? existing.carrier : input.carrier?.trim() || null,
      nextStatus,
      input.retailer === undefined ? existing.retailer : input.retailer?.trim() || null,
      input.notes === undefined ? existing.notes : input.notes?.trim() || null,
      input.estimated_delivery === undefined
        ? existing.estimated_delivery
        : input.estimated_delivery?.trim() || null,
      input.source_email_subject === undefined
        ? existing.source_email_subject
        : input.source_email_subject?.trim() || null,
      id,
    );

  if (input.person_ids) setPackagePeople(id, input.person_ids);

  const actor = input.actor ?? "dashboard";
  if (input.status && input.status !== existing.status) {
    addEvent(id, `Status changed to ${input.status}`, actor, input.status);
  } else if (input.person_ids) {
    addEvent(id, "Assignment updated", actor);
  } else {
    addEvent(id, "Package details updated", actor);
  }

  return getPackage(id);
}

export function deletePackage(id: string): boolean {
  const result = getDb().prepare("DELETE FROM packages WHERE id = ?").run(id);
  return result.changes > 0;
}

export function listEvents(packageId: string): PackageEvent[] {
  return getDb()
    .prepare("SELECT * FROM package_events WHERE package_id = ? ORDER BY created_at DESC")
    .all(packageId) as PackageEvent[];
}

export function upsertFromEmail(input: {
  title: string;
  status: PackageStatus;
  tracking_number?: string | null;
  carrier?: string | null;
  retailer?: string | null;
  notes?: string | null;
  estimated_delivery?: string | null;
  source_email_subject?: string | null;
  person_names?: string[];
  person_ids?: string[];
  actor?: string;
}): PackageWithPeople {
  const actor = input.actor ?? "agent";
  let personIds = [...(input.person_ids ?? [])];

  if (input.person_names?.length) {
    const existing = listPeople();
    for (const name of input.person_names) {
      const match = existing.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
      if (match) {
        if (!personIds.includes(match.id)) personIds.push(match.id);
      } else {
        const created = createPerson({ name });
        personIds.push(created.id);
      }
    }
  }

  personIds = [...new Set(personIds)];

  if (input.tracking_number) {
    const found = findPackageByTracking(input.tracking_number);
    if (found) {
      const mergedPeople = [
        ...new Set([...found.people.map((p) => p.id), ...personIds]),
      ];
      return updatePackage(found.id, {
        title: input.title || found.title,
        status: input.status,
        carrier: input.carrier ?? found.carrier,
        retailer: input.retailer ?? found.retailer,
        notes: input.notes ?? found.notes,
        estimated_delivery: input.estimated_delivery ?? found.estimated_delivery,
        source_email_subject: input.source_email_subject ?? found.source_email_subject,
        person_ids: mergedPeople,
        actor,
      })!;
    }
  }

  return createPackage({
    ...input,
    person_ids: personIds,
    actor,
  });
}

export function createAuthToken(name: string): { token: string; record: { id: string; name: string; token_prefix: string; created_at: string } } {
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
  const tokenHash = hashToken(token);
  const row = getDb()
    .prepare("SELECT id, name FROM auth_tokens WHERE token_hash = ?")
    .get(tokenHash) as { id: string; name: string } | undefined;
  if (!row) return null;
  getDb()
    .prepare("UPDATE auth_tokens SET last_used_at = datetime('now') WHERE id = ?")
    .run(row.id);
  return row;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function getDashboardStats() {
  const byStatus = getDb()
    .prepare("SELECT status, COUNT(*) as count FROM packages GROUP BY status")
    .all() as Array<{ status: PackageStatus; count: number }>;
  const people = getDb().prepare("SELECT COUNT(*) as count FROM people").get() as { count: number };
  const packages = getDb().prepare("SELECT COUNT(*) as count FROM packages").get() as {
    count: number;
  };
  return { byStatus, people: people.count, packages: packages.count };
}
