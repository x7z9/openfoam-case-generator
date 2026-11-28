# Security posture

The site is a static-first Next.js app with two small server endpoints. There are no
accounts, no cookies, no database and no user-content storage, so the attack surface is
narrow and mostly about *what the server will emit*.

## Threat model

| Asset | Threat | Control |
| --- | --- | --- |
| Case files handed to the user | Path traversal / zip-slip (`../../etc/passwd`, absolute paths, Windows device names, control characters) | `sanitizePath` in `lib/engine/packager/zip-builder.ts` rejects the entry; the whole archive is built in memory and never written to disk |
| Case name | Header injection (`\r\nX-Injected:`), XSS in generated Markdown, shell injection in `Allrun`/setup script | `sanitize` strips control characters and `` ` $ \ " ; { } < > | `` before the name is used anywhere; filenames are reduced to `[a-z0-9-]`; heredoc markers are chosen so no file content can close them early |
| Request body | Memory exhaustion with an unbounded stream, JSON bombs | `content-length` check plus a bounded stream reader (`readBounded`), 8 kB budget, 413 |
| Schema | Mass assignment, prototype pollution, type confusion (`"L": "0.1"`, `NaN`, `Infinity`) | Strict zod object: unknown keys rejected, numbers must be finite and in range, enums pinned |
| Client loop | Enumeration / cost abuse | Fixed-window limiter (20 req/min per client key), best effort and documented as such |
| Server output | Metadata leakage, sniffing, framing | `x-powered-by` disabled, `nosniff`, `frame-ancestors 'none'`, CSP without `unsafe-eval`, HSTS, `no-store` on API responses |
| Dependencies | Supply chain | `npm ci` from the lockfile, `npm audit` in review, CI on every push |

Not in scope because the app has no such features: authentication, session fixation,
CSRF (no cookies, no state-changing GETs), IDOR (no per-user resources), file upload, SQL,
SSRF (the server never fetches a user-supplied URL) and stored XSS (nothing is persisted
server-side).

## Verification

Two bots run against the real thing:

```bash
# in-process: exploit attempts against the route handler and engine
npm test --workspace @openfoam-gen/web

# live: headers, traversal, methods, bodies, injection, rate limit, ZIP integrity
npm run start --workspace @openfoam-gen/web -- -p 3200 &
node apps/web/scripts/security-probe.mjs http://127.0.0.1:3200
```

The probe currently reports **103/103** against a production build. CI runs both, plus
Playwright for the UI.

## Known advisories

`npm audit` reports two advisories against the `postcss` copy vendored inside
`next@15.5.29` (CSS stringify XSS, and arbitrary `.map` disclosure through
`sourceMappingURL`).

- They are build-time issues in a CSS pipeline that only ever compiles CSS committed to
  this repository — no user-supplied CSS reaches PostCSS, so they are not exploitable
  here.
- The fix is `next@16.4.6`, which is a major upgrade (App Router behaviour changes,
  `next lint` removal). That upgrade is tracked as a separate change rather than folded
  into this one; `npm audit fix --force` is deliberately **not** run.
- Re-check with `npm audit --omit=dev` before deploying.

## Reporting

Open an issue at <https://github.com/x7z9/openfoam-case-generator/issues> — or a private
security advisory if the report is sensitive.
