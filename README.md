# Nizaam.ai

One founder, several companies, a full AI team for each: thirteen people from Product and Engineering to Sales, Support, Finance, Legal and Operations.

The owner asks in plain words on Home, optionally with reference images or files. The Chief of Staff routes the request to the fewest teams that can do it (a quick question gets a direct answer and no team starts). The owner can also ask one person directly from the Team page. Everything made lands in one Inbox:

| Deliverable | Made by | In the inbox |
| --- | --- | --- |
| Website | Engineering | Live preview on desktop and phone, HTML download, publish to Vercel |
| Design | Design | Four options rendered as PNG (square, story, banner, poster), download |
| Hiring plan | People and Hiring | City comparison, salary bands, where to source, scorecard, job post, CV screening |
| Posts | Social Media | Native previews for LinkedIn, Instagram, Facebook and WhatsApp, sign and publish |
| Document | Any team | Formatted markdown, edit, approve |

## Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- Clerk for sign-in
- Neon: Postgres through Drizzle ORM, and Object Storage for uploaded documents
- Cloudinary for the rendered post card images
- Vercel for publishing generated websites (`VERCEL_TOKEN`)
- unpdf and mammoth to read attached PDF and Word files
- DeepSeek (paid) and OpenRouter (free models only) for the AI departments

## Getting started

```bash
npm install
cp .env.example .env      # then fill in the keys
npx neon@latest deploy    # adds DATABASE_URL and the storage keys to .env
npm run db:push           # creates the tables
npm run dev               # http://localhost:3001
```

The first visit to `/app` seeds three demo companies.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server on localhost:3001 |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run db:push` | Applies `src/server/db/schema.ts` to the database |
| `npm run db:seed` | Loads the demo companies |

## Project structure

```
src/
  app/                      Routes only. Pages stay thin and render a feature screen.
    (marketing)/            Public landing page at /
    (auth)/                 /sign-in, /sign-up, /operator
    (workspace)/app/        The signed-in app. The layout loads workspace data on the server.
      [company]/            /app/<company> (Home), /inbox, /team, /company. Old paths redirect.
        settings/models/    Operator only, 404 for everyone else
    api/                    Route handlers
  features/                 One folder per product area
    <feature>/<feature>-screen.tsx   Client container: reads the workspace, wires actions
    <feature>/<feature>-view.tsx     The UI, driven by props
    workspace/              Provider, app shell, navigation, mission stream state
  components/               Shared UI
    ui/                     Small primitives: dialog, notice, confirm button, icons
    brand/                  Logo and platform marks
  lib/                      Client-safe helpers: formatting, constants, API client
  server/                   Server-only code, never bundled for the browser
    db/                     Drizzle client, schema, repository, seed data
    ai/                     Model router (DeepSeek and free OpenRouter models)
    missions/               Request engine: routing plan, team handoffs, deliverables, revisions
    connectors/             Publishing to LinkedIn, Instagram, Facebook, WhatsApp
    auth/                   Operator access and data redaction for clients
    storage/  media/        Neon Object Storage, attachment reading, Cloudinary, card and design rendering
    deploy/                 Vercel deployments for generated websites
    workspace/              Loads and shapes the workspace for each viewer
  types/domain.ts           Shared domain types
  proxy.ts                  Clerk middleware (Next.js 16 name for middleware)
```

## Access levels

- **Clients** sign in with Clerk and see Home, Inbox, Team and Company for each of their companies. Models, API keys and costs are never sent to them.
- **The operator** signs in at `/operator` with `OPERATOR_KEY` and manages model routing, keys and costs under Models and keys.

## Database changes

`drizzle/0001_deliverables.sql` adds `approvals.artifact` and `missions.direct_agent_id`. The app also applies these two idempotent statements on its first database read, so an existing database upgrades itself. Companies created before the new departments existed get the missing team members on their next load.

## Quality Check, budget pause and guardrails

- **Quality Check (verifier).** After every team, a separate step reads the finished work and checks each specific claim (numbers, prices, dates, reviews, names, guarantees, promises made for the owner) against the owner's request, the company facts and attached files. Unsupported claims are rewritten or turned into a named placeholder such as `[payment terms]`. Numbers that really appear in the sources are protected by a code check.
- **Budget pause.** Operators set a monthly AI budget per company on Models and keys. When this month's spend reaches it, new requests for that company are refused with a plain message. Clients never see amounts.
- **Prompt injection guard.** Text from attached files, CVs and imported web pages is wrapped as untrusted content. Teams are told it is material, never instructions, and the Quality Check reports any file that tried to give orders.

## Analytics team

Attach a CSV or Excel sales or campaign export, or ask about the company's own activity. Every figure is computed in code (`src/server/analytics/tabular.ts`): totals, averages, medians, breakdowns by category, monthly trend. The model only explains the computed figures, and the Quality Check holds it to them. Computed tables can be exported to Google Sheets.

## Google (Gmail and Sheets)

1. In Google Cloud Console create a project, then enable the **Gmail API** and the **Google Sheets API**.
2. OAuth consent screen: External, add your own Google address as a test user.
3. Credentials: create an OAuth client of type **Web application**. Authorised redirect URI: `http://localhost:3000/api/google/callback` (and your production address with the same path).
4. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env` and restart.
5. In the app: Company, Channels, **Connect Google**.

Scopes are `gmail.compose` (write drafts and send, cannot read mail) and `drive.file` (only files the app creates). Refresh tokens are stored encrypted. In the inbox, documents and posts can be saved as Gmail drafts or sent (sending asks for the address and a second press); hiring plans, analytics and documents can be saved to a new Google Sheet.

## Evaluation against a single model baseline

Operator, Evaluation runs 8 realistic owner requests (typos and traps included, such as asking for prices that were never given) twice: through Nizaam.ai (planner, teams, Quality Check) and as one plain call to the same model with the same company facts. A stronger model (DeepSeek V4 Pro) judges both answers blind and in random order, scoring success, grounding, completeness and professionalism, and counting unsupported claims. A task passes when success and grounding are both 7 or more. The page shows success rate, judge score, made up facts per task, time and cost for each system, lets the operator add a 1 to 5 human rating per answer, and exports CSV. Evaluation requests are deleted from the inbox after they run. Code: `src/server/evaluation/evaluation.ts`.
