# OpenFOAM Research Project Generator

A deterministic, browser-local generator for reproducible OpenFOAM / CalculiX research projects.
Pick a version-specific profile, describe the physics, and download a complete case (dictionaries,
mesh dictionaries, run/clean scripts, parameter register, validation report) as a checksummed ZIP.

No AI runtime, no solver in the cloud, no uploads: every draft lives in your browser's IndexedDB.

- **Live app:** https://openfoam-case-generator.vercel.app
- **Bundled specs:** [`docs/specs/`](docs/specs)
- **License:** [MIT](LICENSE)

---

## What it actually does

| Stage | Where | What happens |
| --- | --- | --- |
| Wizard | `apps/web/app/projects/new/page.tsx` | 5-step editor (identity/profile → geometry → fluid & numerics → post-processing/ML → export) with a live validation inspector, per-file preview, copy/download |
| Import | `apps/web/app/settings/page.tsx` + `lib/store/project-store.ts` | Draft list, JSON export/import (schema-validated, 1 MB cap), file picker, set-active |
| Validation | `apps/web/lib/engine/validator/validation-engine.ts` | Stages A–F (inputs, physics, dimensions, version capability, cross-file, numerics) run on every edit; fatal **and** error severities block generation |
| Compilation | `apps/web/lib/engine/case-compiler.ts` | Deterministic `ProjectSpec → files`; distinct file layouts and commands per OpenFOAM profile |
| Serialization | `apps/web/lib/engine/ast/foam-ast.ts` | Typed OpenFOAM AST with injection defence (no raw string concatenation of user input) |
| Packaging | `apps/web/lib/engine/packager/zip-builder.ts` | Path-safe ZIP with `CHECKSUMS.sha256`, file/size caps, duplicate detection |
| API | `apps/web/app/api/validate/route.ts` | Optional server-side validation of a `ProjectSpec` JSON body (1 MB cap, zod-validated) |

### Supported profiles and templates

| Profile | Solver command | Post-processing | Notes |
| --- | --- | --- | --- |
| `foundation-14` (OpenFOAM Foundation v14) | `foamRun` | `foamPostProcess`, function objects in `system/functions` | Modern modular solver syntax |
| `opencfd-2606` (OpenCFD / ESI v2606) | `icoFoam` | `postProcess`, functions inside `controlDict` | Legacy-compatible layout |
| `calculix-2.21` | `ccx` | — | FEA deck (`.inp`), not an OpenFOAM case |
| preCICE 3.1.2 | `precice-config.xml` | — | Partitioned FSI, explicitly experimental |

Templates: lid-driven cavity (Ghia et al. 1982), Hagen–Poiseuille starter channel, backward-facing
step, cylinder wake, CalculiX linear-static cantilever, preCICE flap.

Serial runs execute `blockMesh` → `checkMesh` → solver. Ticking parallel in a `ProjectSpec` adds
`system/decomposeParDict` and an `mpirun`-based `Allrun` (with `reconstructPar`).

Every generated project contains `README.md`, `PROJECT_MANIFEST.json`, `PARAMETERS.csv`,
`VALIDATION_REPORT.md`, `EQUATIONS_AND_ASSUMPTIONS.md`, `RESEARCH_VALIDATION_PLAN.md`,
`SOURCES_AND_REFERENCES.md`, fail-fast `scripts/Allrun` / `scripts/Allclean`, and optional
`analysis/` (Python) and `ml/` (scikit-learn) scaffolds.

## Quick start

```bash
cd openfoam-generator/apps/web
npm ci
npm run dev          # http://localhost:3000
```

Then open **New Project**, keep the defaults (`foundation-14`, lid-driven cavity), and press
**Download Project ZIP** on step 5.

Run the result locally:

```bash
unzip lid-driven-cavity-study-*.zip && cd lid-driven-cavity-study-*
chmod +x scripts/Allrun scripts/Allclean
./scripts/Allrun      # requires a sourced OpenFOAM foundation-14 environment
less logs/checkMesh.log logs/foamRun.log
```

## Quality gates

```bash
cd openfoam-generator/apps/web
npx tsc --noEmit     # typecheck
npm run lint         # eslint (next/core-web-vitals)
npm test             # vitest: core + adversarial security suite
npm run build        # production build
npm run test:e2e     # playwright smoke (needs a prior build)
```

Three suites run in `npm test` (62 tests):

- `tests/unit/core.test.ts` — happy paths: profiles, templates, ZIP security, API route.
- `tests/unit/attack.test.ts` — adversarial: API fuzzing (prototype pollution, oversized bodies, type
  confusion), validation bypass attempts (negative/NaN/zero geometry, unknown units, non-positive
  viscosity), dictionary injection, ZIP traversal variants, mesh degeneracy, patch/BC cross-checks,
  non-finite value leaks, and artifact integrity (`bash -n`, `ast.parse`, JSON, checksum paths).
- `tests/unit/schema.test.ts` — the import/API trust boundary.

Keep `attack.test.ts` adversarial; happy paths belong in `core.test.ts`.

CI (`.github/workflows/ci.yml`) runs typecheck → lint → unit tests → build, then a Playwright smoke
job, on every push and pull request.

## Security model

- **Trust boundary:** everything from JSON import or the API body is validated by
  `lib/domain/project-schema.ts` (zod) before it reaches the compiler — the same schema serves the
  browser importer and `/api/validate`.
- **No string concatenation of user input into OpenFOAM dictionaries.** Words, keys, numbers and
  include paths are asserted/sanitized in `foam-ast.ts`; generated docs strip characters that could
  break a heading, shell script, or Python docstring.
- **ZIP paths** reject absolute paths, drive letters, `..`, empty/`.` segments, control characters and
  Windows device names; total input is capped (500 files / 8 MB).
- **Headers:** strict CSP (no `unsafe-eval` in production), `X-Frame-Options: DENY`,
  `nosniff`, HSTS, restrictive `Permissions-Policy` — see `apps/web/next.config.ts`.
- **Payload caps:** `/api/validate` returns `413` above 1 MB instead of attempting to parse it.

Found a security issue? Please open a private security advisory rather than a public issue.

## Repository layout

```
.
├── .github/workflows/ci.yml      # typecheck, lint, test, build, e2e
├── docs/specs/                   # the original build prompts (design intent)
└── openfoam-generator/
    ├── apps/web/                 # Next.js 15 app (the only app today)
    │   ├── app/                  # routes: landing, wizard, templates, docs, settings, /api/validate
    │   ├── lib/                  # domain types, schema, physics, compiler, templates, store
    │   └── tests/                # vitest unit + adversarial suites, playwright e2e
    ├── package.json              # npm workspaces + turbo
    └── turbo.json
```

## Known limitations

- Static checks only. Nothing here proves your case converges; `scripts/Allrun` runs `checkMesh` and
  the solver locally and you must read the logs.
- 2D templates use a one-cell Z direction with `empty` patches. The "Hagen–Poiseuille" starter is a
  planar channel; use a wedge + `snappyHexMesh` for a truly circular pipe (noted in
  `ANALYTICAL_BENCHMARK.json`).
- Turbulence models are registered in the profile matrix but the wizard currently exposes laminar
  incompressible flow only.
- FSI is marked experimental: exact preCICE / adapter / OpenFOAM version alignment is on you.
- Generated checksums use SHA-256 via WebCrypto; outside a secure context the builder falls back to a
  weak hash and labels it `weak-…`. Extracted projects verify with `sha256sum -c CHECKSUMS.sha256`.
- `npm audit` reports two advisories inside Next.js's bundled PostCSS (`GHSA-qx2v-qp2m-jg93` and
  friends). They affect CSS processing at build time, not request handling; the fix ships with
  Next 16, which also removes `next lint`, so the upgrade is deferred deliberately.
- The wizard exposes CFD inputs only; imported FEA/FSI drafts compile through the API/compiler and
  export path but their geometry is fixed by the template.

## Contributing

Read [`AGENTS.md`](AGENTS.md) (this repo's working agreement: smallest complete change, reuse what
exists, finish the callers/tests your change touches). Then:

1. `cd openfoam-generator/apps/web && npm ci`
2. Make the change; add or extend a test in `tests/unit/`.
3. Run the quality gates above before opening a PR.
