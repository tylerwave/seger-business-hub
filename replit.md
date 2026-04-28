# Tyler AI Business Solutions — Owner Dashboard

A premium, calm, executive command-center built for **Anthony R. Tyler**, owner of Tyler AI Business Solutions in Elgin, SC. Used as the morning starting point: priority inbox, calendar, contacts, call log, AI secretary, and a notes editor with nestable project folders.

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

Deep royal/midnight navy surfaces. Electric blue and warm gold accents. A muted pencil-orange used sparingly for urgency. The Tyler AI logo at `artifacts/tyler-dashboard/public/tyler-ai-logo.png` is the hero element — the chrome stays subdued so the logo dominates. Both light and dark themes are wired in `src/index.css`.

## Features

### Frontend pages
- **Dashboard (/)** — AI morning briefing, KPIs, today's schedule, priority inbox preview, today's calls, recent notes, secretary quick-input
- **Inbox (/inbox)** — Emails grouped by priority. Each row has AI triage, "Reply" via the user's preferred email client (mailto / Gmail web / Outlook web), and copy-address fallback
- **Calendar (/calendar)** — Today + upcoming events with create/edit
- **Contacts (/contacts)** — Searchable directory with quick call/email/log-call actions
- **Calls (/calls)** — Full call log with direction, status, follow-up tracking
- **Projects (/projects)** — Three-pane: nestable folder tree → notes list → auto-saving rich-text editor
- **Secretary (/secretary)** — Conversational AI assistant (gpt-5.4) with live business context
- **Settings (/settings)** — Profile, default email client, business info

### Backend endpoints
All under `/api/*`. Full CRUD for contacts, call logs, calendar events, emails, project folders, notes. Plus:
- `GET /dashboard/summary` — KPI roll-up
- `GET /emails/grouped` — emails grouped by priority + counts
- `POST /emails/:id/triage` — AI re-classifies and summarizes an email
- `POST /emails/:id/draft-reply` — AI drafts a reply (returns subject/body/toEmail)
- `GET /secretary/briefing` — AI morning briefing (with local fallback so the dashboard never blocks)
- `POST /secretary/chat` — Conversational secretary with full live context
- `GET/PATCH /settings/profile` — Owner profile + email-client preference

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

## Recommended next steps

These are not currently wired but would be high-value:

1. **Authentication** — Add Replit Auth or Clerk so this is private to Anthony. The current build assumes single-user network access.
2. **Gmail OAuth** — Connect the real inbox so the AI can read live mail instead of seeded data.
3. **Google Calendar sync** — Two-way sync with Google Calendar so events created in either place are reflected.
4. **Twilio call log import** — Pull real call records from a Twilio number.
5. **Background AI triage** — Run triage automatically on every new email rather than on demand.
