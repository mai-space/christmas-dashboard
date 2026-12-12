import path from "node:path";

process.env.DATABASE_PATH ??= path.join(process.cwd(), "data", "advent.db");

import {
  createAuthToken,
  createPerson,
  getDb,
  listPackages,
  listPeople,
} from "../src/lib/db";

/** Initial workshop state: recipients only — no orders yet. */
function seed() {
  getDb();
  if (listPeople().length > 0 || listPackages().length > 0) {
    console.log("Database already has data — skipping seed.");
    return;
  }

  createPerson({
    name: "Anna",
    email: "anna@example.com",
    color: "#c62828",
    wishlist: "LEGO Winter Village, cozy socks",
    budget: 120,
  });
  createPerson({
    name: "Max",
    email: "max@example.com",
    color: "#1f6b45",
    wishlist: "Espresso beans, board games",
    budget: 80,
  });
  createPerson({
    name: "Lea",
    email: "lea@example.com",
    color: "#d4af37",
    wishlist: "Wool coat",
    budget: 200,
  });
  createPerson({
    name: "Oma Helga",
    email: "helga@example.com",
    color: "#3d5a80",
    wishlist: "Tea assortment",
    budget: 40,
  });

  const { token } = createAuthToken("Demo agent");
  console.log("Seeded recipients only (wishlist/budget, no orders) and a demo MCP token.");
  console.log(`Demo MCP token (save it): ${token}`);
}

seed();
