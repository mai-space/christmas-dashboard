import path from "node:path";

process.env.DATABASE_PATH ??= path.join(process.cwd(), "data", "advent.db");

import {
  createAuthToken,
  createPerson,
  getDb,
  listPackages,
  listPeople,
} from "../src/lib/db";

/**
 * Initial workshop state: recipients only — no orders yet.
 * Orders arrive later via the UI or MCP (upsert_package_from_email / create package).
 */
function seed() {
  getDb();
  if (listPeople().length > 0 || listPackages().length > 0) {
    console.log("Database already has data — skipping seed.");
    return;
  }

  createPerson({ name: "Anna", email: "anna@example.com", color: "#c62828" });
  createPerson({ name: "Max", email: "max@example.com", color: "#1f6b45" });
  createPerson({ name: "Lea", email: "lea@example.com", color: "#d4af37" });
  createPerson({ name: "Oma Helga", email: "helga@example.com", color: "#3d5a80" });

  const { token } = createAuthToken("Demo agent");
  console.log("Seeded recipients only (no orders yet) and a demo MCP token.");
  console.log("Use create_recipient / list_recipients over MCP to manage people before any packages.");
  console.log(`Demo MCP token (save it): ${token}`);
}

seed();
