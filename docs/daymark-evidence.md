# Daymark evidence

| Area | Status |
| --- | --- |
| What changed | Live backend in `lib/server`, `app/api`, `supabase/migrations`, Auth screens, live widget, MCP and worker. Operator notes are in `README.md`. |
| Local tests | Vitest 16 passed. Playwright 3 passed. Typecheck, lint (warnings only) and production build passed. Clean local migration replay passed. Browser path: sign up, onboard, guest book, sign back in and see the booking. Follow-up bug-fix pass re-ran the same checks and verified live logo upload, widget host install, AI simulator slots and labelled Willow demo. |
| Hosted project | `kzxooiokbqwanqusrimn`. Applied `20261222225920`, `20261222225926`, `20261222225929`, `20261222225930`, `20261222225931`, `20261222225935`, `20261223010000`, `20261223020000`. Second dry-run: up to date. Hosted workspaces and bookings: 0. |
| Auth | Verified locally against the local stack. Hosted Auth users were not created. |
| Database | Verified locally and pushed to the hosted project. RLS is on for public tables. Booking RPCs execute only as `service_role`. |
| Widget | Demo and live booking verified in the browser. Embed sends `frame-ancestors *`. |
| Agent transports | REST, MCP initialize and approval routes verified locally. WebMCP reports unsupported in the current browser. Remote MCP still needs a deployed HTTPS origin. |
| Google Calendar | Needs credentials. Worker marks calendar work not required until connected. |
| GoHighLevel | Needs credentials. CRM outage path keeps the appointment. |
| Worker | Verified locally at `/api/internal/worker`. Hosted schedule waits for a deployed HTTPS origin. |

## Smallest remaining steps

1. Create a Google Cloud OAuth client and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Add callback `{origin}/api/oauth/google/callback`. Enable the Calendar API. Add the non-sensitive scopes `calendar.calendarlist.readonly`, `calendar.freebusy`, and `calendar.app.created`.
2. Create a GoHighLevel Marketplace app and set `GHL_CLIENT_ID` and `GHL_CLIENT_SECRET`. Add callback `{origin}/api/oauth/gohighlevel/callback`.
3. Deploy the Next.js app, set hosted env vars, then schedule `POST /api/internal/worker` with `DAYMARK_WORKER_SECRET`.
4. Enable SMTP and the Google Auth provider in the Supabase dashboard for project `kzxooiokbqwanqusrimn`.
