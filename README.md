# Santa's Board

Festive Christmas package-tracking kanban (EN/DE) for families and AI agents. Recipients are set up first; gifts arrive later via the UI, MCP, or a mail ingest webhook.

## Sleigh columns

| Internal status     | English              | German                      |
| ------------------- | -------------------- | --------------------------- |
| `order_placed`      | On Santa's list      | Auf der Wunschliste         |
| `package_sent`      | Out on the sleigh    | Mit dem Schlitten unterwegs |
| `package_pickup`    | Ready at the station | Abholbereit an der Station  |
| `package_delivered` | Under the tree       | Unter dem Baum              |

## Features

1. **Gift secrecy** — hide order contents from a recipient until delivery (`secret` + per-person `hidden_from_recipients`). Use **View as** on the board.
2. **Delivery countdown** — days until Christmas Eve on every card; **At risk** when ETA is late / after Eve (or pickup overdue).
3. **Carrier detection** — DHL, DPD, Hermes, UPS, Amazon from mail/text, with tracking links.
4. **Recipient progress** — “3 of 5 arrived”, plus **wishlist** and **budget**.
5. **Mail ingest** — `POST /api/ingest/mail` (Bearer token) with fingerprint dedupe; optional IMAP poll via `POST /api/cron/imap`.
6. **Notifications** — status-change alerts (Telegram / ntfy / webhook / email hook) and `POST /api/cron/digest` daily Santa digest.
7. **Activity log + undo** — who/which agent changed what; undo last reversible change (UI + MCP).
8. **Per-person visibility** — shared gifts can hide contents from selected people until delivered.
9. **Exports & polish** — CSV + ICS export, pickup-station deadline reminders, snow animation toggle.

## Initial setup: people first

Seed creates recipients (with wishlist/budget) and a demo MCP token — **no packages**.

1. Add recipients in **Nice list / Wunschliste** or via MCP `create_recipient`.
2. Later add gifts in the UI, via MCP, or mail ingest.

## Quick start

```bash
cp .env.example .env
npm install
npm run db:seed
npm test
npm run dev
```

Open http://localhost:3000

## Docker

```bash
export PUBLIC_BASE_URL=http://localhost:3000
docker compose up --build
```

## Environment

| Variable | Purpose |
| -------- | ------- |
| `DATABASE_PATH` | SQLite path (default `./data/advent.db`, Docker `/data/advent.db`) |
| `PUBLIC_BASE_URL` | MCP URL shown in Elf agents page |
| `DASHBOARD_SECRET` | Optional dashboard lock (`x-dashboard-secret` / cookie `advent_dashboard`) |
| `CRON_SECRET` | Bearer/secret for `/api/cron/*` (open if unset) |
| `NTFY_URL` | ntfy topic URL for notifications |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Telegram alerts |
| `NOTIFY_WEBHOOK_URL` | Generic JSON webhook |
| `NOTIFY_EMAIL` / `SMTP_URL` | Email-style notify via HTTP SMTP/webhook bridge |
| `IMAP_HOST` / `IMAP_USER` / `IMAP_PASS` | Optional IMAP polling |
| `IMAP_PORT` / `IMAP_SECURE` / `IMAP_MAILBOX` / `IMAP_LOOKBACK_DAYS` | IMAP options |

See `.env.example`.

## MCP

```
POST {PUBLIC_BASE_URL}/api/mcp
Authorization: Bearer <token>
```

Phase 1: `list_recipients`, `create_recipient`, `update_recipient`, `delete_recipient`  
Phase 2: `upsert_package_from_email`, `ingest_mail`, `update_package`, `list_packages` (optional `viewer_person_id`), `list_activity`, `undo_last_change`, `export_packages_csv`, `daily_digest`

## Key HTTP routes

```http
POST /api/ingest/mail
POST /api/cron/digest
POST /api/cron/imap
GET  /api/export/csv
GET  /api/export/ics
GET  /api/activity
POST /api/activity   # { "action": "undo", "package_id?": "..." }
GET|PATCH /api/settings
GET|POST /api/recipients
GET|POST /api/packages
```

## Theme

Candy-cane header, Santa badge, red / pine / gold, snowfall (toggleable), gift-ribbon cards, festive EN/DE copy.

## Scripts

```bash
npm run dev
npm run build
npm start
npm run db:seed
npm test
```
