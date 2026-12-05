# DataKit

DataKit is a local-first engineering toolkit for inspecting files, mapping schemas, reconciling datasets, and preparing SQL and JSON. This release includes 15 working utilities.

## Run locally

Use Node.js 22 or later and pnpm 11.

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1
```

Open the address printed by Vite. Use Ctrl/Cmd + K to find a tool, then choose **Load sample data** for a synthetic example.

## Validate and host

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Serve `dist/` from the root of a dedicated HTTPS origin on approved internal static hosting. Use `pnpm preview --host 127.0.0.1` for local production checks. No backend or database is required. For offline distribution, share the production directory and serve it through an approved loopback static HTTP server. Opening `index.html` directly from disk does not provide service-worker support.

Configure the headers in [Security](docs/SECURITY.md). Hash routes work without server rewrites. The production service worker caches the release after one visit. Keep old hashed assets available during rollouts so existing tabs can finish work. DuckDB and WASM are outside this release. Future WASM builds need `application/wasm` and a CSP review.

[Tool guide](docs/TOOLS.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Benchmarks](docs/BENCHMARKS.md) · [POC guide](docs/POC.md)

## GitHub Pages

The workflow builds DataKit for `/datakit/`, runs unit and Chromium tests, and deploys only `dist/` on successful pushes to `main`. Set the repository's Pages source to **GitHub Actions**. GitHub Free supports Pages on public repositories using standard runners.

For a local rehearsal, set `DATAKIT_BASE=/datakit/` for both the production build and the browser tests. GitHub Pages manages HTTP response headers. The production document includes DataKit's CSP in a meta tag.
