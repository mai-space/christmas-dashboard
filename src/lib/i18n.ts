import type { Locale, PackageStatus } from "./types";

export const locales: Locale[] = ["en", "de"];
export const defaultLocale: Locale = "en";

const messages = {
  en: {
    brand: "Santa's Board",
    brandAccent: "Board",
    brandLead: "Santa's",
    tagline: "Ho-ho-ho — track every gift from the workshop to under the tree.",
    heroTitle: "Santa's Christmas workshop",
    heroSubtitle: "Red, green & gold sleigh board for presents, family, and elf agents.",
    navBoard: "Workshop",
    navPeople: "Nice list",
    navTokens: "Elf agents",
    language: "Language",
    columns: {
      order_placed: "On Santa's list",
      package_sent: "Out on the sleigh",
      package_pickup: "Ready at the station",
      package_delivered: "Under the tree",
    } satisfies Record<PackageStatus, string>,
    addPackage: "Add a gift",
    addPerson: "Add recipient",
    addRecipient: "Add recipient",
    editRecipient: "Edit recipient",
    createToken: "Create token",
    emptyColumn: "Drop gifts here",
    tracking: "Tracking",
    carrier: "Carrier",
    retailer: "Workshop / shop",
    notes: "Elf notes",
    shared: "Shared gift",
    noPeople: "Unassigned",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    assign: "Who is this for?",
    status: "Sleigh status",
    title: "Gift title",
    name: "Name",
    email: "Email",
    tokenName: "Token name",
    tokenHint:
      "Connect Claude or Cursor with this MCP URL and Bearer token. Agents can read shipping emails and update gifts on the board.",
    tokenCreated: "Copy this token now — Santa will not show it again.",
    copy: "Copy",
    copied: "Copied",
    mcpUrl: "MCP endpoint",
    prefix: "Prefix",
    lastUsed: "Last used",
    never: "Never",
    peopleSubtitle:
      "Set up who receives presents first — no gifts required. One recipient can have many gifts; one gift can be shared.",
    recipientsSetupHint:
      "Recipients live on their own. Create the family list now, then assign orders from the workshop board or via an agent later.",
    recipientsEmptyTitle: "No recipients yet",
    recipientsEmptyBody:
      "Add the people who will receive presents. You can assign gifts to them whenever orders appear.",
    recipientsAssignLater: "Ready for gifts? Assign them on the",
    recipientNoGifts: "No gifts assigned yet",
    recipientGiftCount: "{count} gift(s)",
    confirmDeleteRecipient: "Delete this recipient? Gifts stay on the board, but become unassigned from them.",
    noRecipientsBanner: "Start by adding recipients — no orders yet. Then gifts can land on the sleigh board.",
    recipientsReadyBanner:
      "Recipients are set up. No orders yet — add a gift here, or let an agent create them over MCP when mail arrives.",
    tokensSubtitle:
      "Issue auth tokens so agents can set up recipients first, then create gifts from shipping mail over MCP.",
    sampleBanner: "Gifts on the sleigh — drag to update status, or let agents sync from email.",
    mcpSetupHint:
      "Initial MCP flow: create_recipient / list_recipients first (no orders). Later use upsert_package_from_email and assign person_ids.",
    searchPlaceholder: "Search gifts, tracking, recipients…",
    newPackageTitle: "New gift",
    estimatedDelivery: "Expected under the tree",
    events: "Workshop activity",
    actor: "via",
    noEvents: "No activity yet",
    confirmDelete: "Delete this item?",
    dragHint: "Drag gifts between columns to update status",
    wishlist: "Wishlist",
    budget: "Budget",
    progressLabel: "{arrived} of {total} arrived",
    daysToEve: "{days}d to Christmas Eve",
    atRisk: "At risk",
    secretGift: "Secret until delivery",
    hideFromRecipient: "Hide contents from this person",
    viewAs: "View as",
    viewAsManager: "Santa (full view)",
    trackShipment: "Track",
    pickupDeadline: "Pickup deadline",
    pickupSoon: "Pickup soon",
    exportCsv: "Export CSV",
    exportIcs: "Export calendar",
    undo: "Undo last change",
    activity: "Activity",
    snowOn: "Snow on",
    snowOff: "Snow off",
    openTracking: "Open tracking",
  },
  de: {
    brand: "Santas Board",
    brandAccent: "Board",
    brandLead: "Santas",
    tagline: "Ho-ho-ho — jedes Geschenk von der Werkstatt bis unter den Baum.",
    heroTitle: "Santas Weihnachtswerkstatt",
    heroSubtitle: "Rot-grün-goldenes Schlitten-Board für Geschenke, Familie und Elfen-Agenten.",
    navBoard: "Werkstatt",
    navPeople: "Wunschliste",
    navTokens: "Elfen-Agenten",
    language: "Sprache",
    columns: {
      order_placed: "Auf der Wunschliste",
      package_sent: "Mit dem Schlitten unterwegs",
      package_pickup: "Abholbereit an der Station",
      package_delivered: "Unter dem Baum",
    } satisfies Record<PackageStatus, string>,
    addPackage: "Geschenk hinzufügen",
    addPerson: "Empfänger hinzufügen",
    addRecipient: "Empfänger hinzufügen",
    editRecipient: "Empfänger bearbeiten",
    createToken: "Token erstellen",
    emptyColumn: "Geschenke hier ablegen",
    tracking: "Sendungsnummer",
    carrier: "Versanddienst",
    retailer: "Werkstatt / Shop",
    notes: "Elfen-Notizen",
    shared: "Geteiltes Geschenk",
    noPeople: "Nicht zugewiesen",
    save: "Speichern",
    cancel: "Abbrechen",
    delete: "Löschen",
    edit: "Bearbeiten",
    assign: "Für wen ist das?",
    status: "Schlitten-Status",
    title: "Geschenktitel",
    name: "Name",
    email: "E-Mail",
    tokenName: "Token-Name",
    tokenHint:
      "Verbinde Claude oder Cursor mit dieser MCP-URL und dem Bearer-Token. Agenten können Versand-Mails lesen und Geschenke auf dem Board aktualisieren.",
    tokenCreated: "Token jetzt kopieren — Santa zeigt ihn nicht erneut.",
    copy: "Kopieren",
    copied: "Kopiert",
    mcpUrl: "MCP-Endpunkt",
    prefix: "Präfix",
    lastUsed: "Zuletzt genutzt",
    never: "Nie",
    peopleSubtitle:
      "Lege zuerst fest, wer Geschenke bekommt — ohne Bestellungen. Ein Empfänger kann viele Geschenke haben; ein Geschenk kann geteilt werden.",
    recipientsSetupHint:
      "Empfänger existieren eigenständig. Lege die Liste jetzt an und weise Bestellungen später im Werkstatt-Board oder per Agent zu.",
    recipientsEmptyTitle: "Noch keine Empfänger",
    recipientsEmptyBody:
      "Füge die Personen hinzu, die Geschenke erhalten. Geschenke kannst du zuweisen, sobald Bestellungen da sind.",
    recipientsAssignLater: "Bereit für Geschenke? Weise sie zu in der",
    recipientNoGifts: "Noch keine Geschenke zugewiesen",
    recipientGiftCount: "{count} Geschenk(e)",
    confirmDeleteRecipient:
      "Diesen Empfänger löschen? Geschenke bleiben auf dem Board, die Zuweisung entfällt.",
    noRecipientsBanner:
      "Starte mit Empfängern — noch keine Bestellungen. Danach landen Geschenke auf dem Schlitten-Board.",
    recipientsReadyBanner:
      "Empfänger sind angelegt. Noch keine Bestellungen — füge hier ein Geschenk hinzu oder lass einen Agenten per MCP nachziehen, wenn Mails eintreffen.",
    tokensSubtitle:
      "Auth-Tokens ausstellen, damit Agenten zuerst Empfänger anlegen und später Geschenke aus Versand-Mails per MCP erstellen.",
    sampleBanner: "Geschenke auf dem Schlitten — Status per Drag ändern oder Agenten aus Mails synchronisieren lassen.",
    mcpSetupHint:
      "MCP-Start: zuerst create_recipient / list_recipients (ohne Bestellungen). Später upsert_package_from_email und person_ids zuweisen.",
    searchPlaceholder: "Geschenke, Sendungen, Empfänger suchen…",
    newPackageTitle: "Neues Geschenk",
    estimatedDelivery: "Voraussichtlich unter dem Baum",
    events: "Werkstatt-Aktivität",
    actor: "durch",
    noEvents: "Noch keine Aktivität",
    confirmDelete: "Diesen Eintrag löschen?",
    dragHint: "Geschenke zwischen Spalten ziehen, um den Status zu ändern",
    wishlist: "Wunschliste",
    budget: "Budget",
    progressLabel: "{arrived} von {total} angekommen",
    daysToEve: "{days} T. bis Heiligabend",
    atRisk: "Gefährdet",
    secretGift: "Geheim bis zur Zustellung",
    hideFromRecipient: "Inhalt vor dieser Person verbergen",
    viewAs: "Ansicht als",
    viewAsManager: "Santa (volle Ansicht)",
    trackShipment: "Sendung",
    pickupDeadline: "Abholfrist",
    pickupSoon: "Bald abholen",
    exportCsv: "CSV exportieren",
    exportIcs: "Kalender exportieren",
    undo: "Letzte Änderung rückgängig",
    activity: "Aktivität",
    snowOn: "Schnee an",
    snowOff: "Schnee aus",
    openTracking: "Sendung öffnen",
  },
} as const;

type MessageShape = {
  [K in keyof (typeof messages)["en"]]: string;
} & {
  columns: Record<PackageStatus, string>;
};

export type Messages = MessageShape;

export function getMessages(locale: Locale): Messages {
  return (messages[locale] ?? messages.en) as Messages;
}

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}
