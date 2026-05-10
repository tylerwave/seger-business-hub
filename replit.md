# Yellow Rose Swag & Design — Owner Dashboard

A premium, calm, executive command-center built for **Seger L. Tyler**, owner of Yellow Rose Swag & Design, LLC in Elgin, SC. Contact: yellowroseswag@gmail.com · 318-829-7479. Used as the morning starting point: priority inbox, calendar, contacts, call log, AI secretary, and a notes editor with nestable project folders.

## Project structure

This is a **pnpm monorepo** with three artifacts:

- `artifacts/api-server` — Express + Drizzle backend serving `/api/*`
- `artifacts/tyler-dashboard` — React + Vite frontend mounted at `/`
- `artifacts/mockup-sandbox` — Component preview workspace (auto-installed by template)

Shared libraries live under `lib/`:

- `lib/db` — Drizzle schema + Postgres client
- `lib/api-spec` — single OpenAPI source of truth (`openapi.yaml`)
- `lib/api-client-react` — generated TanStack Query hooks (Orval)
- `lib/api-zod` — generated zod schemas
- `lib/integrations-openai-ai-server` — OpenAI server client (Replit AI proxy)
- `lib/integrations-openai-ai-react` — OpenAI React utilities

## Branding

Deep royal/midnight navy surfaces. Electric blue and warm gold accents. A muted pencil-orange used sparingly for urgency. The brand logo at `artifacts/tyler-dashboard/public/tyler-ai-logo.png` is the hero element — the chrome stays subdued so the logo dominates. (Filename retained for now to avoid breaking references; swap the file to update the visual.) Both light and dark themes are wired in `src/index.css`.

## Features

### Frontend pages
- **Dashboard (/)** — AI morning briefing, KPIs, today's schedule, priority inbox preview, today's calls, recent notes, secretary quick-input
- **Inbox (/inbox)** — Emails grouped by priority. Each row has AI triage, "Reply" via the user's preferred email client (mailto / Gmail web / Outlook web), and copy-address fallback
- **Calendar (/calendar)** — Today + upcoming events with create/edit
- **Contacts (/contacts)** — Searchable directory with quick call/email/log-call actions. New Contact form captures name, title, company, address, email, phone, website, business card image (uploaded to App Storage), and notes. Each card shows all fields plus a clickable business-card lightbox; hover reveals Edit (pencil) and Delete (trash) buttons. Edit reuses the same dialog pre-filled with the existing values.
- **Calls (/calls)** — Full call log with direction, status, follow-up tracking
- **Projects (/projects)** — Three-pane: nestable folder tree → notes list → auto-saving rich-text editor
- **Documents (/documents)** — Central file storage. Upload PDFs / images / text / Office docs by drag-drop or picker; uploads go to App Storage via presigned URL. Each upload triggers fire-and-forget AI analysis (PDF text via `pdf-parse`, images via `gpt-5.4` vision, text directly) that fills in `aiSummary`, `aiDocType`, `aiParties`, `aiAmount`, `aiDate`, and merges generated `tags`. Cards show thumbnail (image) or icon, AI summary, tags, and attached entity chips. Click a card for a lightbox preview (images inline, PDFs in iframe, fallback download). Search matches filename, description, AI fields, tags, and attached-entity names. Filter dropdown narrows by attachment (contacts / builds / projects / unattached). Sparkle button re-runs analysis; trash-can soft-deletes to the Recycle Bin.
- **Builds (/builds)** — Vertical "telemetry" stack of the projects Seger is building. Dark "command center" aesthetic (graduated from the Mission Control mockup family). Each row: cover gradient, name + status dot pulse, mini-metrics (commits, hours, last activity, % complete), sparkline of momentum, gold "next action" callout. Add / edit / soft-delete via dialog. Status drives color: Idea / Building / Live / Maintaining / Archived.
- **Secretary (/secretary)** — Conversational AI assistant (gpt-5.4) with live business context
- **Settings (/settings)** — Profile, default email client, business info

### Backend endpoints
All under `/api/*`. Full CRUD for contacts, call logs, calendar events, emails, project folders, notes, builds. Plus:
- `GET /dashboard/summary` — KPI roll-up
- `GET /emails/grouped` — emails grouped by priority + counts
- `POST /emails/:id/triage` — AI re-classifies and summarizes an email
- `POST /emails/:id/draft-reply` — AI drafts a reply (returns subject/body/toEmail)
- `GET /secretary/briefing` — AI morning briefing (with local fallback so the dashboard never blocks)
- `POST /secretary/chat` — Conversational secretary with full live context
- `GET/PATCH /settings/profile` — Owner profile + email-client preference
- `POST /storage/uploads/request-url` — presigned GCS upload URL for client-side direct upload (used by business-card upload **and** the Documents page). Behind the owner allowlist.
- `GET /storage/objects/{path}` — serves uploaded objects from App Storage. Behind the owner allowlist.
- `GET /storage/quota` — `{ documentCount, totalBytes }` roll-up over live (non-deleted) documents.
- Full CRUD `/documents` + `POST /documents/:id/analyze` — manual re-tag. Create endpoint returns immediately and fires AI analysis in the background so uploads feel instant. AI tagging uses `lib/documentAnalyzer.ts` (pdf-parse for PDFs, gpt-5.4 vision for images, plain-text fallback).

## Workflows

- `artifacts/api-server: API Server` — Express + Drizzle backend
- `artifacts/tyler-dashboard: web` — Vite dev server for the frontend
- `artifacts/mockup-sandbox: Component Preview Server` — sandbox

## Database

Postgres provisioned via Replit. Schema managed with Drizzle (`pnpm --filter @workspace/db run push`). Schemas under `lib/db/src/schema/`. Seed data lives at `artifacts/api-server/scripts/seed.ts` and can be re-run with `cd artifacts/api-server && pnpm exec tsx scripts/seed.ts`.

## AI integration

OpenAI via the Replit AI Integrations proxy (`@workspace/integrations-openai-ai-server`). Model: `gpt-5.4`. No API key needed locally. The briefing endpoint includes a local fallback so the dashboard always renders even if the model call fails.

## Codegen

Edit `lib/api-spec/openapi.yaml`, then run `pnpm --filter @workspace/api-spec run codegen`. This regenerates Orval hooks and zod schemas, then typechecks all libs.

## Live integrations & private access

This dashboard is **owner-only** and now wired to live business data.

### 1. Owner-only authentication (Replit Auth)
- Browser OIDC login via `@workspace/replit-auth-web` (`useAuth` hook). Sessions are signed and stored in the `sessions` Postgres table with `connect-pg-simple`.
- `authMiddleware` decorates every request with `req.user`/`req.isAuthenticated()`.
- `requireOwner` middleware (mounted in `routes/index.ts` after `/api/auth` and `/api/healthz`) returns **401** for anonymous callers and **403** for any signed-in user whose email is not in the `OWNER_EMAIL` allowlist (defaults to `yellowroseswag@gmail.com`).
- The frontend `<AuthGate>` in `App.tsx` shows the Login screen when signed out, an Access Denied screen for the wrong email, and the dashboard for the owner. Sign-out lives in **Settings**.

### 2. Gmail integration — send-only mode (`POST /api/gmail/send`)
- The Replit Gmail blueprint only grants `gmail.send` (and add-on / labels scopes); it does **not** grant `gmail.readonly` or `gmail.modify`. As a result, listing inbox messages always returns 403, and the `syncGmailInbox()` code path is intentionally inert.
- `POST /api/gmail/sync` returns a no-op shape `{ imported: 0, skipped: 0, total: 0, triaged: 0, note: "..." }` so legacy clients don't error.
- `POST /api/gmail/send` (zod-validated `{ to, subject, body, fromName? }`) builds an RFC 2822 message, base64url-encodes it, and POSTs to `/gmail/v1/users/me/messages/send` through the connector proxy. Headers are CR/LF-stripped to prevent injection.
- The Inbox page's **Reply** button now opens a dialog: it calls `POST /api/emails/:id/draft-reply` for an AI-drafted subject + body, lets the owner edit, then sends via the new endpoint.
- **To get true live inbox read** (option 2 from the original design), set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN` as secrets and rewire `lib/gmail.ts:syncGmailInbox` to call Google directly with `gmail.readonly` scope. The schema and `external_id` dedupe logic are already in place.

### 3. Two-way Google Calendar sync (`POST /api/gcal/sync`)
- Pulls events from −7d to +60d on the primary calendar, dedupes by `external_id = "gcal:<id>"`, and **updates** existing rows when Google's copy changes.
- `POST /api/calendar/events` (manually-created events) best-effort pushes to Google via `pushEventToGoogleCalendar`, then writes the returned `gcal:<id>` back. Synced events carry `source = "gcal"` so the push path never fires for them — no infinite loop.

### 4. Twilio call log import (`POST /api/twilio/sync`)
- Resolves the account SID from the connector, lists recent calls, normalizes direction/status, and inserts with `external_id = "twilio:<sid>"`.
- "Sync Twilio" button on the Calls page.
- **Status:** The Twilio integration prompt was dismissed. The endpoint and button are wired and will start working as soon as Twilio is connected — either via the integration flow or by storing `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` as secrets and updating `lib/twilio.ts` to read them. Don't re-propose the integration unless asked.

### 5. Background auto-triage (`jobs/autoTriage.ts`)
- Boots on server start (15 s delay), then runs:
  - **Gmail poll every 10 min** — imports new mail and triages it inline.
  - **Triage sweep every 5 min** — picks up any un-triaged email (no `aiSummary` and not archived) and runs the model.
- All connector calls are wrapped — if Google or Twilio is unreachable the worker logs a warning and keeps running.

### Connector + sync state
- `lib/connectors.ts` exposes a singleton `ReplitConnectors` and an `isConnectorAvailable(name)` probe.
- `integration_sync` table (one row per provider) stores last-sync timestamps; surfaced at `GET /api/integrations/status` and rendered on the Settings page next to each service.

### Tables touched
- `emails`, `calendar_events`, `call_logs` each gained `external_id` (UNIQUE) + `source` columns for dedupe.
- New tables: `users`, `sessions` (Replit Auth), `integration_sync`.

### Demo / sandbox forks (`DEMO_MODE` env var)
- The dashboard supports running as a guest-testable sandbox by setting `DEMO_MODE=true` on the deployment.
- `lib/demoMode.ts` is the single source of truth; backend `/api/auth/user` returns `isDemoMode` so the frontend can render an amber `<DemoBanner>` across the top.
- When `DEMO_MODE=true`:
  - `POST /api/gmail/send` short-circuits with a fake success response and never hits Google. The Inbox UI's Reply flow still appears to work.
  - `POST /api/calendar/events` skips the best-effort push to Google Calendar.
  - All read paths and AI features still function normally (against the demo's own database).
- The frontend owner check is now **server-driven**: `/api/auth/user` returns `isOwner` based on the deployment's `OWNER_EMAIL` secret. To onboard a guest tester on a fork, just add their email to that secret — no code change needed.
- Re-seed the demo's database any time with `cd artifacts/api-server && pnpm run seed` (uses the existing `scripts/seed.ts` which truncates and inserts realistic-looking fake data).

### 7. Invoice Ticketing + Production Board — May 2026
- **Tables**: `invoices`, `invoice_items`, `invoice_templates` (all with `deleted_at` for soft-delete).
- **Invoice numbers**: `YYMMDDNN` — last two of year + month + day + 2-digit counter that resets daily (e.g. `26051001`). Generated server-side in `nextInvoiceNumber()`; UNIQUE constraint guards against races.
- **Routes**: full CRUD + `PATCH /invoices/:id/status` (kanban moves), `POST /invoices/:id/duplicate`, `POST /invoices/:id/email` (sends PDF via Gmail multipart attachment — demo-mode safe).
- **Frontend**: `/invoices` (list + KPIs), `/invoices/new` and `/invoices/:id` (builder with contact picker, grouped Adult/Child size dropdown, jspdf PDF, email dialog, save/load templates, Yellow Rose logo + invoice-# pill in header), `/production` (6-stage kanban: Pending → Designing → Printing → Pressing → Ready → Delivered).
- **Defaults**: 8% tax; product catalog T-Shirt $18 / Hoodie $35 / Polo $28 / Tote $15 / Hat $22.
- **Recycle Bin**: invoices integrated alongside other entities — soft-delete, restore, delete forever.
- **Gmail attachments**: `lib/gmail.ts` extended with optional `attachments[]` (multipart/mixed, RFC-compliant base64 line wrapping + RFC-2047 header encoding).

### 6. Recycle Bin / soft-delete (`/api/trash`, `/trash` page) — Apr 2026
- All 8 user-facing tables (`emails`, `contacts`, `call_logs`, `project_folders`, `calendar_events`, `notes`, `builds`, `documents`) gained a nullable `deleted_at` timestamptz column.
- Every existing `DELETE /api/<entity>/:id` is now a **soft delete** (`SET deleted_at = NOW()`). All list / by-id / dashboard / secretary read paths filter out `deleted_at IS NOT NULL`.
- New router `routes/trash.ts`:
  - `GET /api/trash` → `{ total, emails[], contacts[], calls[], projects[], events[], notes[] }`, each item `{ id, title, subtitle, deletedAt }`.
  - `POST /api/trash/restore/:type/:id` — scoped to rows with `deleted_at IS NOT NULL` (404 otherwise).
  - `DELETE /api/trash/forever/:type/:id` — same scope; cannot ever hard-delete a live row through this endpoint.
  - `POST /api/trash/empty` — purges every soft-deleted row across all 6 tables in one shot.
- **Project folder cascade**: `DELETE /api/projects/folders/:id` recursively soft-deletes the folder + every descendant folder + every note inside any of them, in one transaction. Restore acts on a single folder only — children stay in the bin so the user can restore them selectively.
- Frontend: new `pages/Trash.tsx` (sectioned list, restore + delete-forever per row, "Empty trash" with confirm dialog, empty state). Sidebar entry "Recycle Bin" between Secretary and User Guide. Route `/trash`.
- OpenAPI updated with `TrashItem`, `TrashContents`, `TrashEmptyResult` schemas + 4 new operations. Codegen regenerates React-Query hooks: `useGetTrash`, `useRestoreFromTrash`, `useDeleteForever`, `useEmptyTrash`.
- **Why this exists**: production DB cannot be wiped via the agent's read-only SQL access — the owner clears live data herself by deleting from the dashboard then choosing "Empty trash".
