export const PACKAGE_STATUSES = [
  "order_placed",
  "package_sent",
  "package_pickup",
  "package_delivered",
] as const;

export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

export type Locale = "en" | "de";

export type CarrierId = "DHL" | "DPD" | "Hermes" | "UPS" | "Amazon" | "Other";

export interface Person {
  id: string;
  name: string;
  email: string | null;
  color: string;
  wishlist: string | null;
  budget: number | null;
  created_at: string;
}

/** Recipient with gift progress (arrived / total). */
export interface PersonWithStats extends Person {
  gift_count: number;
  arrived_count: number;
}

export interface PackagePersonLink {
  person_id: string;
  hidden_from_recipient: boolean;
  person?: Person;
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
  pickup_deadline: string | null;
  secret: boolean;
  source_email_subject: string | null;
  mail_fingerprint: string | null;
  created_at: string;
  updated_at: string;
}

export interface PackageWithPeople extends Package {
  people: Person[];
  /** Per-assignee hidden-gift flags (shared-order visibility). */
  assignments: PackagePersonLink[];
  tracking_url: string | null;
  days_to_christmas_eve: number;
  at_risk: boolean;
  /** True when content is redacted for the current viewer. */
  redacted?: boolean;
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
  before_json: string | null;
  after_json: string | null;
  undone: boolean;
  created_at: string;
}

export interface MailIngestRecord {
  id: string;
  fingerprint: string;
  subject: string | null;
  package_id: string | null;
  created_at: string;
}
