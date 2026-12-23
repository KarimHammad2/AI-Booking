# Daymark analytics audit

Statuses: verified locally, verified against provider, incomplete, blocked, simulation only.

Audit started 23 December 2026 against the local stack. The hosted project `kzxooiokbqwanqusrimn` was inspected read-only, then additive migrations were applied after local tests and a dry run. Existing local workspaces were not reset. Hosted workspaces remained at 0 before and after the push. No hosted seed was applied.

| Flow / screen / control | Entry point | Persistence | Permission check | Result | Failing test | Fix | Final evidence | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Register and sign in | `/create-account`, `/sign-in` | Supabase Auth, `profiles` | Session cookies | Works locally | | | Vitest, Playwright, browser sign-in | verified locally |
| Create business | `/onboarding` | `daymark_create_workspace` | Signed-in user | Works locally | | | Booking and analytics fixture tests | verified locally |
| Tenant isolation | Dashboard APIs | RLS on public tables | Membership | Cross-tenant reads denied, including analytics events | `tests/integration/rls.test.ts`, `tests/integration/analytics-isolation.test.ts` | Analytics tables revoked from `anon`/`authenticated` except installation select | Isolation tests passed | verified locally |
| Services and channels | Services page | `services` | Owner writes | Works locally | | | Browser setup | verified locally |
| Availability rules | Availability page | Hours, breaks, overrides, buffers | Owner writes | Works locally | Willow fixture | | Existing availability tests | verified locally |
| Google Calendar OAuth | Integrations | `connections`, credential RPCs | Owner | Tokens stored through service-role RPCs | `tests/integration/providers.test.ts` | `daymark_store_credentials` | Fake Google server stored and refreshed tokens | verified locally |
| Google token refresh | Worker | Credentials | Server | Refreshed token persisted | providers test | `refreshGoogle` writes credentials | Fake provider refresh during calendar list | verified locally |
| Google calendar selection | Integrations | `connections.google_calendar_id` | Owner | Daymark creates its own Google calendar and saves busy-calendar choices | providers test | `/api/app/integrations` | Fake Calendar API created `daymark-cal` | verified locally |
| Google busy check | Availability | Google freeBusy | Server | Busy times are read from the Daymark calendar and the chosen conflict calendars | providers test | Free/busy result | `getGoogleBusy` returned `ok` after the Daymark calendar existed | verified locally |
| Google event write | Worker | Calendar API | Server | Writes once and reuses the mapped event id | providers test | `provider_mappings` | Fake Google writes stayed at 1 after retry | verified locally |
| GoHighLevel OAuth | Integrations | `connections` | Owner | Tokens stored through credential RPCs | providers test | Same credential RPCs | Fake HighLevel credentials stored | verified locally |
| GoHighLevel location/calendar | Integrations | `ghl_location_id`, `ghl_calendar_id` | Owner | Selection API and manage sheet | providers test | List and save | Fake calendar list available | verified locally |
| CRM contact and appointment | Worker | HighLevel API | Server | Retry updates the mapped appointment | providers test | `provider_mappings` | Appointment count stayed 1 after retry | verified locally |
| CRM cancel | Worker | HighLevel API | Server | Mapped appointment deleted | providers test | Cancel mapped appointment | Fake appointment removed | verified locally |
| Enquiry CRM sync | Worker | HighLevel API | Server | Contact upserted and lead marked synced | providers test | Upsert contact | Enquiry lead `crm_state` synced | verified locally |
| Disconnect | Integrations | Connections | Owner POST | GET returns 405; one provider's jobs cancelled | | POST, one provider | Disconnect routes | verified locally |
| Guest booking page | `/book/[slug]` | Intents, bookings, leads | Published widget | Works locally | widget builder e2e | | Playwright booking | verified locally |
| Widget confirm | REST confirm | Booking RPC | Server-issued widget session | Widget header alone cannot obtain the approval token | `tests/integration/approval.test.ts` | Widget session required | Approval test passed | verified locally |
| Agent approval page | `/approve/[token]` | Intent | One-time nonce and same-origin human POST | Prefetch GET does not issue a nonce; POST without human header fails | approval test | Review nonce, Decline | Approval and channels tests passed | verified locally |
| REST channel | `/api/v1` | `bookings.source` | Header and registered client | Unregistered REST stored as Unknown | channels test | Unknown unless registered client or MCP | Channels test expected Unknown | verified locally |
| Pending calendar | Confirm RPC | `pending_calendar` | Server | Distinct pending state when calendar is required | booking lifecycle | `p_require_calendar` | Confirm RPC writes pending vs confirmed | verified locally |
| Reschedule | Staff sheet | Occupancy | Member | Old time held while calendar pending | lifecycle | Pending move RPC | Reschedule RPC keeps pending times | verified locally |
| Completed / no-show | Booking detail | Bookings | Member | Authorised status actions | | `daymark_mark_booking_outcome` | Booking sheet actions | verified locally |
| Decline | Approval page | Intent | Token and nonce | Decline action | approval | `daymark_decline_intent` | Approval page Decline button | verified locally |
| Sync labels | Booking detail, leads | `calendar_state`, `crm_state` | Member | `not_required` is not shown as synced | | Distinct labels | Workspace mapping | verified locally |
| Overview totals | Overview | Client-side bookings | Member | Business timezone, selected range, uncapped axis, dash for zero leads | | Local dates | Browser Overview at 23 December 2026 | verified locally |
| Booking list cap | Bootstrap | Bookings and leads | Member | Paginated reads | | `loadAll` | Workspace loader | verified locally |
| AI simulator | AI agents | None on live | Member | Live confirm is simulated | | Keep isolated | | simulation only |
| Willow demo | `/book/willow-nursery` | Seed data | None | Isolated from live tables | channels test | Keep isolated | Playwright demo | simulation only |
| Analytics | `/dashboard` Analytics | Report SQL | Membership and `can_view_reports` | Six tabs read `daymark_report_period` | `tests/integration/analytics-fixture.test.ts` | Full module | Fixture totals matched; browser tabs at 390, 768 and 1440 | verified locally |
| Site tracking | `widget.js` | Sessions and events | Installation id, origin, consent | Page views require consent; browser cannot write bookings | `tests/integration/tracking.test.ts` | Host script and ingest | Replay dropped; forged confirm ignored | verified locally |
| Live Google / HighLevel | Provider APIs | | | No OAuth client credentials in this environment | | Fake providers for local tests | | blocked |
| Hosted migrations | Linked project `kzxooiokbqwanqusrimn` | | | Dry-run, push, second dry-run up to date | | Additive set including `20261223030000` and `20261223040000` | History, 8 new tables, RLS, service-role report execute | verified locally |

## Acceptance totals

The fixture in `tests/integration/analytics-fixture.test.ts` matched:

- visitors 10, sessions 12, page views 25
- website funnel `[12, 8, 7, 6, 5, 4, 3, 3]`
- linked sessions 4, widget opens 8, widget bookings 3
- AI-referred visitors 3, sessions 3, converted sessions 2
- agent journeys 4, clients 3, calls 16, agent funnel `[4, 4, 3, 2, 2]`, confirmed 2
- confirmed bookings 6: website 3, AI 2, manual 1
- AI-influenced bookings 3
- new leads 8, converted leads 6
- crawler requests 10

## Checks run

- `tsc --noEmit`
- `eslint .` with existing image warnings only
- `vitest run` 35 tests, serial workers
- `playwright test` 5 tests
- `next build`
- Local `EXPLAIN ANALYZE` used `analytics_events_workspace_time_idx`
- Browser Analytics tabs and Overview link

## What stayed unverified

- Live Google Calendar and GoHighLevel OAuth, because no client credentials are configured.
- Tracking on a real customer website, and remote MCP over the public internet, because this app has no deployed HTTPS address.

## Owner walkthrough

1. Sign in and open Analytics. Empty live workspaces show zeros and dashes, not invented traffic.
2. Open Booking widget and copy the installer. Pages without the form use `data-analytics="only"`.
3. Grant consent with `Daymark.consent('granted')`. Deny or reset clears optional identifiers.
4. Open `/widget-test?business=your-slug`, grant consent, visit the page, open the widget and complete a booking.
5. Return to Analytics. Coverage changes after the first accepted event. Diagnostics reads isolated `environment=test` events from `?daymark_debug=1`.
6. Connect Google or HighLevel when credentials exist, then choose a calendar in Manage. Test connection reports missing credentials or an empty calendar list.
7. Export CSV from Sync & health. Spreadsheet formulas are prefixed.

Installer and consent examples are in `docs/daymark-analytics-install.md`. Metric formulae are in `docs/daymark-metrics.md`.
