import type { CarrierId } from "./types";

const PATTERNS: Array<{ id: CarrierId; re: RegExp }> = [
  { id: "DHL", re: /\bdhl\b|deutsche\s+post/i },
  { id: "DPD", re: /\bdpd\b/i },
  { id: "Hermes", re: /\bhermes\b|myhermes/i },
  { id: "UPS", re: /\bups\b/i },
  { id: "Amazon", re: /\bamazon\b|amzl|amazon\s*logistics/i },
];

export function detectCarrier(text: string, explicit?: string | null): CarrierId | null {
  if (explicit?.trim()) {
    const hit = PATTERNS.find((p) => p.id.toLowerCase() === explicit.trim().toLowerCase());
    if (hit) return hit.id;
    const fromExplicit = PATTERNS.find((p) => p.re.test(explicit));
    if (fromExplicit) return fromExplicit.id;
  }
  for (const p of PATTERNS) {
    if (p.re.test(text)) return p.id;
  }
  return null;
}

export function trackingUrl(carrier: string | null | undefined, trackingNumber: string | null | undefined): string | null {
  if (!trackingNumber?.trim()) return null;
  const code = encodeURIComponent(trackingNumber.trim());
  const c = (carrier ?? "").toLowerCase();
  if (c.includes("dhl")) {
    return `https://www.dhl.de/de/privatkunden/dhl-sendungsverfolgung.html?piececode=${code}`;
  }
  if (c.includes("dpd")) {
    return `https://tracking.dpd.de/status/de_DE/parcel/${code}`;
  }
  if (c.includes("hermes")) {
    return `https://www.myhermes.de/empfangen/sendungsverfolgung/?trackingNumber=${code}`;
  }
  if (c.includes("ups")) {
    return `https://www.ups.com/track?tracknum=${code}`;
  }
  if (c.includes("amazon")) {
    return `https://www.amazon.de/progress-tracker/package/?trackingId=${code}`;
  }
  return null;
}

export function extractTrackingNumber(text: string): string | null {
  const patterns = [
    /\b(\d{20,22})\b/, // DHL-ish
    /\b([A-Z]{2}\d{9}[A-Z]{2})\b/i, // international
    /\b(1Z[A-Z0-9]{16})\b/i, // UPS
    /\b(H\d{18,})\b/i, // Hermes-ish
    /\b(\d{14,})\b/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}
