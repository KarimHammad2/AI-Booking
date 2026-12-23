# Daymark

Live booking and lead platform for service businesses. Staff, the website widget and customer-approved AI agents share one scheduling engine.

## Local start

1. Start Colima or Docker, then `supabase start`.
2. Copy `.env.example` to `.env.local` and fill the local Supabase URL and keys from `supabase status`.
3. Generate `DAYMARK_TOKEN_ENCRYPTION_KEY` with `openssl rand -hex 32` and set `DAYMARK_WORKER_SECRET`.
4. `corepack pnpm install`
5. `corepack pnpm exec playwright install chromium` if browser tests are needed.
6. `corepack pnpm dev`
7. In another terminal, `corepack pnpm worker` after the app is running.

Local Auth mail is captured by the Supabase stack. Dashboard: [http://localhost:3000](http://localhost:3000). Demo booking: `/book/willow-nursery`. Live booking: `/book/[slug]`. Widget host test page: `/widget-test?business=[slug]`.

## Tests

```sh
corepack pnpm test
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm build
corepack pnpm exec playwright test
```

Concurrency and reset commands run only against the local stack:

```sh
supabase db reset --local --yes
```

## Hosted database

The confirmed project is **AI booking** `kzxooiokbqwanqusrimn`. This CLI uses `--linked`, not `--remote`.

```sh
supabase migration list --linked
supabase db push --linked --dry-run
supabase db push --linked
supabase gen types typescript --linked --schema public
```

Do not seed sample businesses on the hosted project. Do not run `supabase db reset --linked`.

## Callbacks

Replace the origin with `NEXT_PUBLIC_APP_ORIGIN`.

- Auth callback: `{origin}/auth/callback`
- Forgot password: `{origin}/forgot-password`
- Password reset: `{origin}/reset-password`
- Google Calendar: `{origin}/api/oauth/google/callback`
- GoHighLevel: `{origin}/api/oauth/gohighlevel/callback`
- Worker: `POST {origin}/api/internal/worker` with `Authorization: Bearer $DAYMARK_WORKER_SECRET`

## Provider scopes

- Google Calendar: `https://www.googleapis.com/auth/calendar.calendarlist.readonly`, `https://www.googleapis.com/auth/calendar.freebusy`, and `https://www.googleapis.com/auth/calendar.app.created`. Daymark creates its own Google calendar and writes bookings there.
- GoHighLevel: `calendars.readonly calendars.write contacts.readonly contacts.write`
- Continue with Google uses the Google provider in Supabase Auth, separate from Calendar OAuth.

## REST example

```sh
curl "$NEXT_PUBLIC_APP_ORIGIN/api/v1/businesses/{slug}/services"
curl "$NEXT_PUBLIC_APP_ORIGIN/api/v1/businesses/{slug}/availability?service_id={id}&from=2027-01-22&to=2027-01-22"
```

Agent confirmation always returns a review URL. The customer confirms on `/approve/[token]`.

## MCP

Streamable HTTP endpoint: `{origin}/mcp/{slug}`

```sh
curl -X POST "$NEXT_PUBLIC_APP_ORIGIN/mcp/{slug}" \
  -H "content-type: application/json" \
  -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"example","version":"1.0.0"}}}'
```

Tools: `list_services`, `get_availability`, `prepare_booking`, `confirm_booking` (returns `approval_required`), `get_booking_status`, `submit_enquiry`.

## Widget

```html
<div id="daymark-booking"></div>
<script src="{origin}/widget.js" data-business="{slug}" data-target="#daymark-booking" defer></script>
```

Popup mode: add `data-mode="popup"`. Floating popup: add `data-mode="popup"` and `data-placement="floating"`. Direct link: `{origin}/book/{slug}`. Embed: `{origin}/embed/{slug}`.

## Troubleshooting

- Dashboard redirects to `/sign-in` when the session is missing.
- A new account with no business is sent to `/onboarding`.
- `/book/willow-nursery` is the labelled demo and does not write live tables.
- Google Calendar and GoHighLevel stay on **Needs connection** until OAuth credentials and a successful connect exist.
- Worker calls without `DAYMARK_WORKER_SECRET` return 401.
- Anonymous Data API reads of `workspaces` are denied by design. Public booking uses `/api/v1`.

## Recovery

- Local schema recovery: `supabase db reset --local --yes`, then restart `corepack pnpm dev`.
- Hosted recovery: restore from the Supabase dashboard backup for `kzxooiokbqwanqusrimn`. Do not reset the hosted database.

## Remaining external setup

- Google Cloud OAuth client with Calendar API. Add the non-sensitive Calendar scopes above, including `calendar.app.created` if it is missing from the picker. Enable the Google provider in Supabase Auth for Continue with Google. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- GoHighLevel Marketplace app client ID and secret. Set `GHL_CLIENT_ID` and `GHL_CLIENT_SECRET`.
- Deployed HTTPS origin for hosted worker cron, remote MCP and third-party embeds. Then schedule `POST /api/internal/worker`.
- SMTP in Supabase Auth, project `kzxooiokbqwanqusrimn`, for reliable verification and reset emails.

Until those are configured, Google Calendar and GoHighLevel show **Needs connection**. The platform is not live on the public internet until the app is deployed.
