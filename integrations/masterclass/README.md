# Case generator as a section of a course site

`case-generator-section.patch` makes this generator a **section** of
[OpenFOAM-Research-Masterclass](https://github.com/x7z9/OpenFOAM-Research-Masterclass)
instead of a standalone app: same engine, rebuilt on that site's components, tokens and
file conventions (no iframe, no second design system).

The patch adds, in that repository:

| File | Purpose |
| --- | --- |
| `src/lib/casegen.ts` | This generator's spec → validation → case files → ZIP pipeline, ported to plain TypeScript. Depends only on that site's `src/lib/foam.ts` dictionary helpers, so its output matches the eleven curated project generators. |
| `src/lib/casegen.test.ts` | 26 vitest cases: blocking rules, derived quantities, mesh↔field patch coverage for 4 geometries × 2 profiles, brace/JSON/finiteness of every emitted file, name sanitizer, ZIP layout and checksum manifest. |
| `src/pages/Generator.tsx` | The section UI in the site's own idiom (inputs, derived quantities, checks A–F, file browser, export). |
| `src/App.tsx`, `src/components/Layout.tsx`, `src/pages/Home.tsx` | `#/generator` route, nav item `07`, hero entry point. |
| `README.md`, `.gitignore`, `package.json` | Section table, dev commands, `test`/`typecheck` scripts, vitest dev dependency, ignore rules. |

## Applying it

```bash
git clone https://github.com/x7z9/OpenFOAM-Research-Masterclass.git
cd OpenFOAM-Research-Masterclass
git am /path/to/case-generator-section.patch
npm ci
npm test          # 26/26
npm run typecheck
npm run build
```

The patch was produced against `main` at `ed064f0` and re-applied to a fresh clone from
that commit before being added here.

## What is *not* ported

The browser section keeps the engine and the exported case format. The standalone
repository additionally has a Next.js API route, a zod-checked JSON project schema, a
CLI-ish import flow and end-to-end tests — those are server/integration concerns that do
not belong in a static, backend-free course site.
