export const PACKAGE_STATUSES = [
  "order_placed",
  "package_sent",
  "package_pickup",
  "package_delivered",
] as const;

export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

export type Locale = "en" | "de";

export interface Person {
  id: string;
  name: string;
  email: string | null;
  color: string;
  created_at: string;
}

/** Recipient with assignment count (0 when no gifts yet). */
export interface PersonWithStats extends Person {
  gift_count: number;
}

export interface Package {
  id: string;
  title: string;
  tracking_number: string | null;
  carrier: string | null;
  status: PackageStatus;
  retailer: string | null;
  notes: string | null;
  estimated_delivery: string | null;
  source_email_subject: string | null;
  created_at: string;
  updated_at: string;
}

export interface PackageWithPeople extends Package {
  people: Person[];
}

export interface AuthToken {
  id: string;
  name: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

export interface PackageEvent {
  id: string;
  package_id: string;
  status: PackageStatus | null;
  message: string;
  actor: string;
  created_at: string;
}
