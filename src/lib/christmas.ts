/** Next Christmas Eve (Dec 24) relative to `from`. */
export function nextChristmasEve(from = new Date()): Date {
  const year = from.getFullYear();
  let eve = new Date(year, 11, 24, 23, 59, 59);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (start > eve) eve = new Date(year + 1, 11, 24, 23, 59, 59);
  return eve;
}

export function daysUntilChristmasEve(from = new Date()): number {
  const eve = nextChristmasEve(from);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const eveDay = new Date(eve.getFullYear(), eve.getMonth(), eve.getDate());
  return Math.round((eveDay.getTime() - start.getTime()) / 86400000);
}

/** Parse YYYY-MM-DD or ISO date to local date at noon. */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value?.trim()) return null;
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

/**
 * At risk when estimated arrival is after Christmas Eve, or already past while not delivered.
 */
export function isAtRisk(opts: {
  status: string;
  estimated_delivery?: string | null;
  pickup_deadline?: string | null;
  now?: Date;
}): boolean {
  if (opts.status === "package_delivered") return false;
  const now = opts.now ?? new Date();
  const eve = nextChristmasEve(now);
  const eta = parseDateOnly(opts.estimated_delivery);
  if (eta && eta > eve) return true;
  if (eta && eta < new Date(now.getFullYear(), now.getMonth(), now.getDate()) && opts.status !== "package_delivered") {
    return true;
  }
  const pickup = parseDateOnly(opts.pickup_deadline);
  if (opts.status === "package_pickup" && pickup) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (pickup < today) return true;
    // Reminder window: due within 2 days
    const inTwo = new Date(today);
    inTwo.setDate(inTwo.getDate() + 2);
    if (pickup <= inTwo) return true;
  }
  return false;
}

export function pickupReminderDue(opts: {
  status: string;
  pickup_deadline?: string | null;
  now?: Date;
}): boolean {
  if (opts.status !== "package_pickup") return false;
  const pickup = parseDateOnly(opts.pickup_deadline);
  if (!pickup) return false;
  const now = opts.now ?? new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const inTwo = new Date(today);
  inTwo.setDate(inTwo.getDate() + 2);
  return pickup <= inTwo;
}
