# OpenFOAM Research Masterclass — one site, course + tool

A full-stack Next.js application that merges the two earlier repositories:

| Repo | What it brought |
| --- | --- |
| [OpenFOAM-Research-Masterclass](https://github.com/x7z9/OpenFOAM-Research-Masterclass) | The course: overview, eight-module curriculum, eleven curated projects with parametric case generation, open-source toolchain, equation handbook, calculators, references — plus the editorial design system (paper/ink/teal, Fraunces + Inter + JetBrains Mono). |
| [openfoam-case-generator](https://github.com/x7z9/openfoam-case-generator) | The engine and the studio: deterministic case compiler, validator, hardened ZIP packager, project schema, the wizard, and the free-form case generator now served by an API. |

The result is **one application, one design language, one deployment**: every section is a route, the generator is a real server endpoint, and nothing is embedded in an iframe.

## Sections

| Route | Section |
| --- | --- |
| `/` | Overview |
| `/curriculum`, `/curriculum/[module]` | Eight modules: derivations, dictionary excerpts, exercises, references |
| `/projects`, `/projects/[project]` | Eleven curated projects; each generates a complete case, previewable and downloadable |
| `/generator` | **Case generator** — free-form: two distribution profiles × four canonical geometries, checks A–F, server-built ZIP |
| `/tools`, `/handbook`, `/calculators`, `/references` | Toolchain, equations, calculators, bibliography |
| `/studio`, `/studio/new` | Project wizard (physics → parameters → validation → export) |
| `/templates`, `/docs`, `/settings` | Template catalogue, documentation, local drafts |
| `/api/generate`, `/api/validate` | Server endpoints |

## The generator is the full-stack part

```
Browser (checks A–F as you type, live derived quantities)
   │  POST /api/generate  { CaseSpec }            ← strict zod schema, 8 kB cap, 20 req/min
   ▼
Route handler
   ├─ re-validates with the same engine (blocking vs warning)
   ├─ builds every dictionary (blockMeshDict, controlDict, fields, fvSchemes/fvSolution, Allrun …)
   └─ packs with the hardened ZIP writer (path validation, executable bits, SHA-256 manifest)
   ▼
application/zip, Content-Disposition: "<slug>.zip", Cache-Control: no-store
```

If the network is unavailable the page falls back to the **same** packer in the browser, so a static deployment still exports cases.

## Development

```bash
cd openfoam-generator
npm ci
npm run dev      --workspace @openfoam-gen/web     # http://localhost:3000
npm run build    --workspace @openfoam-gen/web
npm test         --workspace @openfoam-gen/web     # 115 unit + UI + attack tests
npm run lint     --workspace @openfoam-gen/web
npm run test:e2e --workspace @openfoam-gen/web     # Playwright (browser download needed)
```

Live attack probe against a running server:

```bash
npm run start --workspace @openfoam-gen/web -- -p 3200 &
node apps/web/scripts/security-probe.mjs http://127.0.0.1:3200
```

## What is tested

- **115 vitest cases** — engine (62), case generator (27+), API attack suite (16), UI bots (10) driven through Testing Library in jsdom.
- **Live probe** — headers, CSP, path traversal, method handling, content-type enforcement, oversized/chunked bodies, prototype pollution, control characters, header injection, rate limiting, ZIP integrity, reflection, sitemap.
- **Playwright** — routes, headers, navigation without reloads, mobile menu, generator validation → server download, project lab, calculators, wizard export.
- CI runs typecheck, lint, tests, build, the probe and the browser suite on every push.

See [SECURITY.md](SECURITY.md) for the threat model and the known-advisory position.

## Design system

One palette, defined in `tailwind.config.ts` and `app/globals.css`:

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#fbfbf9` | page background |
| `ink` | `#12161c` | primary text |
| `mute`, `faint` | `#5f6875`, `#98a0ab` | secondary/tertiary text |
| `line` | `#e7e6e0` | hairline borders |
| `accent`, `accent-soft` | `#0b5d63`, `#e8f2f2` | links, active states |
| `warm`, `warm-soft` | `#b4532a`, `#fbf0ea` | warnings, blocking findings |
| `code` | `#11161d` | code surfaces |

Fraunces for headings, Inter for body, JetBrains Mono for dictionaries. The studio pages were written against `blue-*`/`gray-*`; those ramps are re-pointed at the same palette so the whole site reads as one product.

## Deployment

### GitHub Pages

The site publishes as a fully static export. GitHub Pages cannot run Node, so the two
API route handlers are parked during the build (`scripts/build-static.mjs`) and the
generator falls back to packing cases in the browser with **the same** hardened writer
the API uses — same files, same checksums, same archive layout.

```bash
cd openfoam-generator/apps/web
NEXT_PUBLIC_BASE_PATH=/openfoam-case-generator \
NEXT_PUBLIC_SITE_URL=https://x7z9.github.io/openfoam-case-generator \
npm run build:static                      # → out/
node scripts/static-probe.mjs out /openfoam-case-generator
```

Two workflows publish that tree; pick one (both are on by default):

| Workflow | Needs | Repository setting |
| --- | --- | --- |
| `pages.yml` — artifact + `deploy-pages` | `pages: write` on the installation | Settings → Pages → Source: **GitHub Actions** |
| `pages-branch.yml` — force-push to `gh-pages` | `contents: write` only | Settings → Pages → Source: **Deploy from a branch** → `gh-pages` / (root) |

`pages.yml` checks the Pages configuration first and skips the deploy with a notice
until the source is set, so a push never turns red because of a missing repository
setting. The static bot runs in both workflows: it serves the export the way Pages does
(at the repo subpath, `index.html` per directory, `404.html` for unknown paths) and
fails if any page, chunk, icon or stylesheet escapes the base path.

Static hosting cannot send security headers; the export carries the same policy as a
`<meta http-equiv="Content-Security-Policy">` tag (all directives except
`frame-ancestors`, which has no meta equivalent).

### Vercel / container

Connect the repo with root directory `openfoam-generator/apps/web`. The API routes run as
Node functions (`maxDuration` 15 s) and `next start` serves the same pages with the
header-based CSP. Set `NEXT_PUBLIC_SITE_URL` so metadata, sitemap and robots use your
domain.

## Accuracy and scope

- Target **OpenFOAM-ESI v2312**; the Foundation **v14** layout is generated as an alternative profile (`foamRun`, `physicalProperties`, `momentumTransport`, `system/functions`).
- Static checks are self-consistency checks. They never replace `checkMesh`, residual monitoring or a benchmark comparison.
- No solver runs in the browser or on the server: cases are files, not results.

OpenFOAM® is a registered trademark of OpenCFD Ltd (ESI Group). This is an independent educational resource, not affiliated with or endorsed by OpenCFD or the OpenFOAM Foundation.

## License

MIT — see [LICENSE](LICENSE).
