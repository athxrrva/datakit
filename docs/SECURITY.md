# Privacy and security

Production processing occurs in browser workers and the UI. SQL utilities generate or format text. No SQL execution engine, backend, credentials, analytics, or external API is part of the MVP. React renders data as text. Workbook formulas are not evaluated. CSV mapping exports neutralize cells that might be interpreted as formulas. XLSX exports write input fields as typed string cells.

Only theme, favourite IDs and recent IDs are kept in localStorage. A service worker stores static assets in Cache Storage. Files, contents, options and results are kept in memory while a tool is open. Downloads and clipboard copies are initiated explicitly.

Deploy at an HTTPS origin dedicated to DataKit. Loopback HTTP is supported for local evaluation. The production document includes a restrictive CSP. Vite development serves HMR assets and is intended for synthetic development data.

## Hosting headers

Apply these for documents. The policy is also embedded in the production HTML, except for the frame restriction, which requires a response header.

```text
Content-Security-Policy: default-src 'self'; connect-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Serve JS and worker scripts as JavaScript. Apply `default-src 'none'; script-src 'self'; connect-src 'none'; worker-src 'none'` to the dedicated processing-worker script. Allow same-origin asset fetches for `sw.js` with `default-src 'none'; connect-src 'self'`. Serve the HTML and service worker with `Cache-Control: no-cache`; hashed assets can use a long immutable cache lifetime.

The Playwright privacy check observes browser requests and browser-stored preferences while processing synthetic XLSX and SQL inputs. It also exercises tools after disabling network access. Repeat browser tests after changing the asset pipeline or hosting policy.

## Dependency licences

The installed direct runtime packages declare MIT (React, React DOM, Papa Parse, SQL Formatter, ExcelJS), ISC (Lucide React) and OFL-1.1 (Inter). The direct development packages declare MIT or Apache-2.0. The lockfile records the dependency graph. Review transitive packages against the organization's approved distribution policy before an enterprise rollout.
