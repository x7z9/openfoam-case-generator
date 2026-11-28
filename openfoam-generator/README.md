# OpenFOAM Case Generator (application workspace)

Deterministic, local-first, research-grade simulation project compiler for OpenFOAM
(Foundation v14, OpenCFD v2606), CalculiX FEA, preCICE FSI, and scientific ML/post-processing
scaffolds — now also hosting the OpenFOAM Research Masterclass course as the site's sections.

Routes, sections and the server API are documented in the [root README](../README.md).

## Quick Start

```bash
npm install
npm --workspace=@openfoam-gen/web run dev
```

## Verification

```bash
npm --workspace=@openfoam-gen/web test          # 115 unit, UI and attack tests
npm --workspace=@openfoam-gen/web run lint
npm --workspace=@openfoam-gen/web run build
npm --workspace=@openfoam-gen/web run test:e2e  # Playwright, needs a browser download
```

Live attack probe against a production build:

```bash
npm --workspace=@openfoam-gen/web run start -- -p 3200 &
node apps/web/scripts/security-probe.mjs http://127.0.0.1:3200
```

## Online Hosting (Vercel / Cloudflare Pages)

1. Copy `apps/web/.env.example` to `apps/web/.env.local` (or set in host dashboard):
   - `NEXT_PUBLIC_SITE_URL` — production URL for `sitemap.xml`, `robots.txt`, and OpenGraph
   - `NEXT_PUBLIC_GOOGLE_VERIFICATION` — Google Search Console meta verification token
2. Deploy `apps/web` (e.g. `npx vercel --cwd apps/web --prod`).
