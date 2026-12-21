# Shotclock Super Admin

This independent Next.js portal runs on port 3103. Administrators sign in with an administrator account provisioned through the Shotclock API. League owners and scorekeepers use their separate Shotclock sign-in.

## Local setup

Use Node 24 and pnpm 11.8.0. Install dependencies with `pnpm install --frozen-lockfile`. The defaults in `.env.example` work with the local NestJS API on port 3101. Set overrides in an untracked `.env.local` when needed.

| Server variable | Default | Purpose |
| --- | --- | --- |
| `APP_ORIGIN` | `http://localhost:3103` | Exact browser origin, including scheme and any nonstandard port, without a trailing slash |
| `AUTH_API_URL` | `http://localhost:3101` | Trusted NestJS base URL, excluding `/admin` |
| `ADMIN_GATEWAY_SECRET` | unset | Sent with every `/admin` request to prove it comes from this portal. Use the same value of at least 32 bytes as the API, which requires it in production |
| `AUTH_GATEWAY_SECRET`, `AUTH_TRUSTED_CLIENT_IP_HEADER` | unset | Forward each visitor's address so sign-in limits apply per visitor. Set both, only behind an ingress that strips and replaces that single-IP header, and add this server's address to the API's `AUTH_TRUSTED_GATEWAY_IPS` |

Use `pnpm dev` and open [the admin portal](http://localhost:3103). Use the configured hostname consistently. For production, serve the portal over HTTPS on its own trusted host, forward the original Host header, and configure both variables as exact HTTPS origins without trailing slashes. Cookies are scoped to a host and shared across its ports. The secure cookie uses the localhost development exception. `pnpm start` serves the production output on 3103.

## Workflows

- The dashboard links to organizations, users and pending invitations. League totals lead to per-organization counts. Active seasons lead to active organizations. The API provides aggregate counts for these two metrics.
- New organization sends an owner invitation. The organization exists after acceptance. Invitations show acceptance and delivery separately. A failed delivery can be retried or sent to a corrected address. Resending invalidates the previous link.
- Organizations provides overview, leagues, access and activity tabs. Suspension blocks management while published pages stay available. Archiving hides published pages and revokes pending transfers. Restoring preserves any suspension.
- Users is read-only. Activity logs filter by action, organization, search text and inclusive UTC dates. Apply commits the form to the URL and resets pagination. Avoid sharing URLs containing personal search terms.
- Feedback lists pilot problems, suggestions and questions. **Needs a reply** shows items waiting for the operator: new, or with a new sender comment. Urgent and high priority come first, then untriaged items, then the longest waiting. Filter by type, priority or an `FB-XXXXXXXX` reference (notification emails link to `/feedback?reference=`). The review shows the message, page and device context and the full history. Saving can change the status or priority and add a reply, which is shown to the sender and emailed to them, and a private note, which only Super Admin sees. A priority change or note alone leaves the item waiting. The dashboard counts feedback awaiting a reply.
- System checks API and database health and shows the latest migration, release label, start time and open error groups. Error groups combine repeats of the same failure from the API or the organizer app. Each shows where it happened, how often, first and last seen, the redacted message and stack. Filter by state, source or an `ERR-XXXXXXXX` reference (error alert emails link to `/system?reference=`). Mark a group resolved once a fix ships. It reopens, with another alert, if it happens again. The dashboard counts open error groups.
- Account supports password changes and signing out other sessions. Use the theme control to cycle through system, light and dark modes.

## Session boundary

The protected layout checks the session through `/admin/auth/me`. The browser calls only `/api/admin/...`. The route delegates to `lib/gateway.ts` for method, path, query, JSON field and origin checks. NestJS enforces authorization, rate limits, session expiry and business rules. The gateway discards upstream response headers and returns a separate `__Host-shotclock-admin` session cookie with Secure, HttpOnly, SameSite=Strict and Path=/.

TanStack Query holds resource data in memory. Passwords and bearer tokens stay out of query keys, caches and browser storage APIs. The browser stores a theme preference and a session-change timestamp for cross-tab refresh. The page proxy sets a nonce-based content security policy. Configure infrastructure to avoid logging request bodies, credentials, cookies or private search parameters.

When the API returns `REAUTH_REQUIRED` after five minutes, the confirmation stays open. The next submission verifies the password separately before retrying suspension, archiving, ownership transfer or invitation resend, including email correction.

## Checks

`pnpm test` runs isolated gateway tests with synthetic requests, workflow tests and React markup checks. No database or running server is needed. `pnpm lint` runs ESLint. For interactive verification in an isolated environment, check keyboard navigation, dialog dismissal, mobile drawers, delivery failures, session expiry and reauthentication on a corrected resend.
