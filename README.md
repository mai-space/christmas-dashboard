# Santa Board

Festive Christmas package-tracking kanban for families and AI agents. Claude or Cursor can read shipping emails, extract gift status, and update the board over MCP with an auth token.

**Statuses (sleigh columns):**

| Internal status     | English              | German                      |
| ------------------- | -------------------- | --------------------------- |
| `order_placed`      | On Santa's list      | Auf der Wunschliste         |
| `package_sent`      | Out on the sleigh    | Mit dem Schlitten unterwegs |
| `package_pickup`    | Ready at the station | Abholbereit an der Station  |
| `package_delivered` | Under the tree       | Unter dem Baum              |

## Initial setup: people first, no orders

On first run the workshop starts with **recipients only** — **no orders/packages yet**.

1. Add who receives presents in **Recipients / Empfänger** (UI) **or** via the MCP connector (`create_recipient` / `list_recipients`).
2. The kanban stays empty until gifts appear.
3. Later, create orders in the UI or let an agent call `upsert_package_from_email` / `update_package` and assign `person_ids`.

Recipients are first-class:

- Create, edit, and delete with no gifts required (`gift_count: 0` is normal).
- Empty state when there are zero recipients.
- One gift can be shared across several people; deleting a recipient only clears assignments.

Seed data creates a small family list (Anna, Max, Lea, Oma Helga) and a demo MCP token — **zero packages**.

## Features

- Drag-and-drop workshop kanban with Santa / Christmas theme (EN + DE)
- Recipients-first setup (UI + MCP), orders optional until later
- Shared gift assignments
- Agent MCP endpoint with Bearer auth tokens
- REST API for packages, recipients, and tokens
- SQLite persistence (volume-friendly for Docker)

## Quick start (local)

Requirements: Node.js 22+

```bash
cp .env.example .env
npm install
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (redirects to `/en`). Switch language with **EN / DE** in the header.

First-run flow: set up **Recipients** (UI or MCP) → empty workshop → add gifts when orders exist.

## Docker

```bash
export PUBLIC_BASE_URL=http://localhost:3000
docker compose up --build
```

App: [http://localhost:3000](http://localhost:3000)  
Data volume: `advent-data` → `/data/advent.db` inside the container.

Or with plain Docker:

```bash
docker build -t santa-board .
docker run --rm -p 3000:3000 \
  -e PUBLIC_BASE_URL=http://localhost:3000 \
  -v santa-data:/data \
  santa-board
```

## Environment

See `.env.example`.

| Variable           | Default                 | Purpose |
| ------------------ | ----------------------- | ------- |
| `DATABASE_PATH`    | `./data/advent.db`      | SQLite file |
| `PUBLIC_BASE_URL`  | `http://localhost:3000` | Shown in Agent magic / MCP config |
| `DASHBOARD_SECRET` | _(unset)_               | If set, dashboard APIs need cookie `advent_dashboard` or header `x-dashboard-secret`. MCP still uses Bearer tokens. |

## Connect Claude or Cursor (MCP)

1. Open **Agent magic** / **Agenten-Magie** in the UI.
2. Create a token and copy it once.
3. Point your agent at the MCP JSON-RPC endpoint:

```
POST {PUBLIC_BASE_URL}/api/mcp
Authorization: Bearer <token>
Content-Type: application/json
```

Example Cursor MCP config:

```json
{
  "mcpServers": {
    "santa-board": {
      "url": "http://localhost:3000/api/mcp",
      "headers": {
        "Authorization": "Bearer adv_…"
      }
    }
  }
}
```

### MCP tools

**Phase 1 — people only (no orders):**

| Tool | What it does |
| ---- | ------------ |
| `list_recipients` | List recipients with `gift_count` (0 until gifts exist) |
| `get_recipient` | Fetch one recipient |
| `create_recipient` | Create a recipient; no package required |
| `update_recipient` | Edit name / email / color |
| `delete_recipient` | Delete recipient (assignments cleared; gifts remain if any) |

**Phase 2 — when mail / orders arrive:**

| Tool | What it does |
| ---- | ------------ |
| `list_packages` | List gifts (empty until something is created) |
| `get_package` | Fetch one gift |
| `upsert_package_from_email` | Create/update from mail extraction (matches on tracking number) |
| `update_package` | Change status, details, or `person_ids` assignment |
| `delete_package` | Remove a gift (recipients stay) |

Aliases: `list_people`, `create_person` → same as recipient create/list.

Example MCP setup (recipients only):

```json
{ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
  "params": { "name": "create_recipient", "arguments": { "name": "Anna", "email": "anna@example.com" } } }
```

```json
{ "jsonrpc": "2.0", "id": 2, "method": "tools/call",
  "params": { "name": "list_recipients", "arguments": {} } }
```

Later, agents read shipping emails and call `upsert_package_from_email` with one of:

`order_placed` · `package_sent` · `package_pickup` · `package_delivered`

## REST API (same auth)

- Dashboard (browser): open when `DASHBOARD_SECRET` is unset, or send the secret.
- Agents: `Authorization: Bearer <token>`

```http
GET    /api/recipients          # also /api/people
POST   /api/recipients
GET    /api/recipients/:id
PATCH  /api/recipients/:id
DELETE /api/recipients/:id
GET    /api/packages
POST   /api/packages
PATCH  /api/packages/:id
DELETE /api/packages/:id
GET    /api/tokens               # dashboard only
POST   /api/tokens               # dashboard only
DELETE /api/tokens/:id           # dashboard only
GET|POST /api/mcp               # agent Bearer token
```

Recipient payloads include `gift_count`. `POST /api/packages` with `"from_email": true` uses the same upsert logic as the MCP tool. Assign with `person_ids` (one or many).

## Data model (short)

- `people` — recipients (standalone)
- `packages` — gifts / orders with sleigh status
- `package_people` — many-to-many assignments (optional)
- `auth_tokens` — hashed MCP/API tokens
- `package_events` — activity log

## Scripts

```bash
npm run dev       # development server
npm run build     # production build
npm start         # run production server
npm run db:seed   # seed sample workshop data (skips if DB already has rows)
```

## Theme

**Santa's Board** is fully Christmas-themed: candy-cane header stripe, Santa badge, red / pine green / gold palette, snowfall, gift-ribbon cards, and sleigh / tree / present motifs. Column names and UI copy are festive in English and German (On Santa's list → Under the tree / Auf der Wunschliste → Unter dem Baum) while staying clear for daily use.
