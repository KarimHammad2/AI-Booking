# Daymark implementation checklist

Persistent record for the live booking platform.

## Target

- Hosted project: **AI booking** `kzxooiokbqwanqusrimn` (eu-west-2).
- CLI linked to that ref. This CLI uses `--linked`.
- Local PostgREST uses `v16.2` tagged as `v17.2`.

## Completed

- Frontend baseline, local Supabase stack, migrations, RLS, grants and generated types.
- Supabase Auth, protected dashboard, onboarding, invitations and business switching.
- Shared availability and booking engine, REST v1, MCP, WebMCP bridge, approval page.
- Live `/book/[slug]`, embed route and versioned widget installer. Willow demo stays isolated.
- Google and GoHighLevel OAuth routes, encrypted credentials, outbox worker and retry.
- Hosted migrations applied. Second dry-run empty. Hosted workspaces and bookings remain empty.

## Tested

- Vitest: 16 tests, including timezone, Willow fixture, 20-way slot race, tenant isolation, agent approval, idempotent confirm, cancel, MCP initialize and worker auth.
- Playwright: 3 demo and sign-in checks.
- Local `supabase db reset --local` replayed every migration, then the Vitest suite passed again.
- `tsc --noEmit`, ESLint (warnings only), `next build`.
- Browser: create account, onboarding, empty dashboard, guest booking on `/book/harbour-studio`, booking visible after sign-out and sign-in, Integrations showing Needs connection, live widget at 390 px, Willow demo at 768 px.
- Bug-fix pass: availability cache, awaited saves, worker drain, disconnected integration copy, lead partial updates, retry origin checks, London widget month, booking-sheet form reset, live logo upload, widget host test page, AI simulator slots, and Settings contact email. Re-ran typecheck, lint, Vitest, Playwright and `next build`. Browser checked Availability, Booking widget, AI agents, Integrations, Settings, `/book/harbour-studio-3`, `/embed/harbour-studio-3`, `/widget-test?business=harbour-studio-3` and `/book/willow-nursery`.
- Settings pass: editable profile name, contact email/phone/location, timezone/time format/language dropdowns, team list and invites. Local migration `20261223030000_daymark_profile_language.sql` applied. Browser saved and reloaded Settings, invited then revoked a staff email, and confirmed 12-hour times plus public location on `/book/harbour-studio-3`. Original Harbour Studio values were restored afterwards.

## Externally blocked

- Google Calendar OAuth client, Calendar API, and the non-sensitive scopes `calendar.calendarlist.readonly`, `calendar.freebusy`, and `calendar.app.created`.
- Google sign-in provider in Supabase Auth.
- GoHighLevel Marketplace app.
- Deployed HTTPS origin for hosted worker, remote MCP and third-party embeds.
- Production SMTP for Auth emails.

## Next

- Add the provider credentials above, deploy the app, then point hosted cron at `/api/internal/worker`.

## UI control map

| Screen | Live write |
| --- | --- |
| Sign in / create account | Supabase Auth |
| Dashboard | Workspace-scoped server reads |
| Bookings | Shared booking engine |
| Leads | `leads` table |
| Services / availability / widget | Catalogue, schedule, widget tables and business logo storage |
| Settings | Business profile, regional preferences, owner name/language, team invites |
| AI simulator | Isolated; live connections show REST/MCP endpoints |
| Integrations | OAuth connections and outbox |
| `/book/willow-nursery` | Labelled demo |
| `/book/[slug]` | Live public booking |
| Landing page | Unchanged demo |
