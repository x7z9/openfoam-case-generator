# OpenFOAM Case Generator

Deterministic, local-first, research-grade simulation project compiler for OpenFOAM (Foundation v14, OpenCFD v2606), CalculiX FEA, preCICE FSI, and scientific ML/post-processing scaffolds.

## Quick Start

```bash
npm install
npm --workspace=@openfoam-gen/web run dev
```

## Verification

```bash
npm --workspace=@openfoam-gen/web test
npm --workspace=@openfoam-gen/web run lint
npm --workspace=@openfoam-gen/web run build
npm --workspace=@openfoam-gen/web run test:e2e
```

## Online Hosting (Vercel / Cloudflare Pages)

1. Copy `apps/web/.env.example` to `apps/web/.env.local` (or set in host dashboard):
   - `NEXT_PUBLIC_SITE_URL` — production URL for `sitemap.xml`, `robots.txt`, and OpenGraph
   - `NEXT_PUBLIC_GOOGLE_VERIFICATION` — Google Search Console meta verification token
2. Deploy `apps/web` (e.g. `npx vercel --cwd apps/web --prod`).
