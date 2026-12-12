import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "santa-board-"));
process.env.DATABASE_PATH = path.join(tmp, "test.db");

async function main() {
  const { detectCarrier, trackingUrl } = await import("../src/lib/carriers");
  const { daysUntilChristmasEve, isAtRisk } = await import("../src/lib/christmas");
  const {
    createPerson,
    createPackage,
    listPeopleWithStats,
    redactForViewer,
    undoLastEvent,
    updatePackage,
  } = await import("../src/lib/db");
  const { ingestMail } = await import("../src/lib/mail");

  assert.equal(detectCarrier("Your DHL parcel is on the way"), "DHL");
  assert.ok(trackingUrl("DHL", "1234567890")?.includes("dhl"));
  assert.ok(daysUntilChristmasEve() >= 0);
  assert.equal(
    isAtRisk({
      status: "package_sent",
      estimated_delivery: "2099-12-30",
    }),
    true,
  );

  const anna = createPerson({ name: "Anna", wishlist: "Books", budget: 50 });
  const stats = listPeopleWithStats().find((p) => p.id === anna.id)!;
  assert.equal(stats.gift_count, 0);
  assert.equal(stats.arrived_count, 0);
  assert.equal(stats.wishlist, "Books");

  const gift = createPackage({
    title: "Secret book",
    status: "package_sent",
    carrier: "DHL",
    tracking_number: "00340434161000000099",
    secret: true,
    person_ids: [anna.id],
    hidden_from_recipients: { [anna.id]: true },
    estimated_delivery: "2026-12-20",
    actor: "test",
  });
  assert.ok(gift.tracking_url);
  assert.equal(gift.secret, true);

  const redacted = redactForViewer(gift, anna.id);
  assert.equal(redacted.redacted, true);
  assert.match(redacted.title, /Secret/);

  updatePackage(gift.id, { status: "package_delivered", actor: "test" });
  const afterDeliver = redactForViewer(
    (await import("../src/lib/db")).getPackage(gift.id)!,
    anna.id,
  );
  assert.notEqual(afterDeliver.redacted, true);

  const first = ingestMail({
    subject: "DHL: unterwegs",
    body: "Sendung 00340434161000000111 ist unterwegs. Lieferung 2026-12-22",
    message_id: "msg-1",
  });
  assert.equal(first.duplicate, false);
  const dup = ingestMail({
    subject: "DHL: unterwegs",
    body: "Sendung 00340434161000000111 ist unterwegs. Lieferung 2026-12-22",
    message_id: "msg-1",
  });
  assert.equal(dup.duplicate, true);

  const beforeUndo = (await import("../src/lib/db")).getPackage(gift.id)!;
  assert.equal(beforeUndo.status, "package_delivered");
  undoLastEvent(gift.id);
  const undone = (await import("../src/lib/db")).getPackage(gift.id)!;
  assert.equal(undone.status, "package_sent");

  console.log("All feature tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
