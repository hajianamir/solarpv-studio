# SolarPV Studio

Cross-platform web application for Solar PV power-plant engineering: system sizing, PV array design, structural and foundation checks, grid and protection analysis, yield and loss modelling, and financial feasibility (LCOE / NPV / IRR).

Bilingual (Persian / English) engineering workspace served by a Node/Express backend with a React front end, an optional Python research laboratory, and a set of HTTP APIs.

> [!IMPORTANT]
> **Design references, not certification.** Every calculation in this repository is a
> screening and design aid. Standards and references are cited for traceability of the
> equations (IEC, ASCE, IEEE, ISO, pvlib, NREL SAM, SATBA, ...); a cited source or a passing
> internal test is **not** independent engineering validation, field validation, or a
> conformity assessment. Results must be reviewed by a qualified engineer before use.

## What it does

SolarPV Studio covers a utility/power-plant (IPP, grid-tied), on-grid-with-backup, and off-grid standalone workflow, organised as a phased EPC sidebar:

1. **Siting & geotechnics** - interactive Leaflet map, geocoding, provider climate data (NASA POWER / PVGIS / OpenStreetMap) with a calibrated regional analytical fallback, and soil-texture / geotechnical screening.
2. **Loads, system mode & equipment** - electrical load profiling, catalogue of modules / inverters / batteries, MV-substation and inverter-block sizing.
3. **PV array & grid integration** - advanced array design (string sizing, MPPT windows, NOCT/thermal derate, bifacial and BIPV), I-V curve / single-diode model, upstream grid and harmonics (THD) screening.
4. **Balance of plant & civil** - cable sizing, earthing and lightning protection BOM, MV-substation bays, ASCE 7-22 / EC7 wind and snow, foundation sizing, single-line diagram and CAD plant layout.
5. **Yield & losses** - 14-stage waterfall loss model, 24-hour energy balance, 3D shading (Three.js ray-traced shading + sun-path), tracker backtracking, solar pumping.
6. **Finance & reporting** - mode-aware LCOE / NPV / IRR, Iranian guaranteed-purchase regulations and benefit indicators, scenario comparison, and formal EPC report export (PDF, Word .docx, Excel .xlsx).

An optional, opt-in **research laboratory** (`services/pvlib_research`) exposes extra Python model groups (portfolio analytics, single-diode reference, electrochemistry/PyBaMM, thermal, PV/T-PEM coupling, incoherent optics, material inventory, battery protocol) behind explicit feature flags. These are research tools, not production product features.

## Repository layout

| Path | Purpose |
|------|---------|
| `src/App.tsx` | Root shell: phased sidebar navigation, tab routing, HUD, i18n |
| `src/components/` | Feature tabs (PV array, BESS, structural, MV, protection, finance, reports, studies, ...) |
| `src/engine/` | Engineering engines: PV physics, electrical sizing, structural, protection, tracker, bifacial, corrosion, snow, soiling, geotech, financial, reporting |
| `src/engine/core/` | Shared contracts and numerical leaves (thermal derate, solar geometry, MPPT, uncertainty, diode solver, model registry) |
| `src/engine/dataGateway/` | External data providers with circuit breaker, rate limiting, geocode cache |
| `src/engine/workers/` | Web workers for off-main-thread numerical work |
| `src/contracts/`, `src/studies/`, `src/referenceModels/` | Typed boundary contracts, operational studies, reference-model adapters |
| `server.ts` | Express API + static serving + persistence (`data/solar-db-snapshot.json`) |
| `scripts/` | Test, benchmark, verification and fixture-generation scripts |
| `services/pvlib_study`, `services/pvlib_research`, `services/power_dynamics` | Pinned Python (pvlib 0.13.1) study/research workers |
| `sdk/solarpv_sdk` | Minimal Python client for opt-in data review |
| `docs/` | Architecture, ADRs, feature specs, audit evidence, operations and maintenance notes |
| `skills/` | Agent skills for navigation, engineering lifecycle, formula audit, string sizing |

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + Vite 6 + TypeScript 5 (strict, `verbatimModuleSyntax`) |
| Styling | Tailwind CSS 3 (industrial palette, ADR-008) |
| 3D / Maps | Three.js + Leaflet |
| Backend | Express 4 run via `tsx` |
| Validation | Zod |
| Reporting | pdf-lib, docx, exceljs |
| Tests | Custom TS benchmark/verification runner (`tsx`) + `c8` coverage |
| State / persistence | In-memory `InMemorySolarDatabase` + browser `localStorage` (`solarpv_project_save`); server snapshot file |
| Optional Python | pvlib 0.13.1 (pinned), NumPy, SciPy, pandas, optional PyBaMM |
| PWA | Service worker with precached assets (production builds only) |

Runtime: **Node.js 20.19+, 22.13+, or 24+**. Optional Python research features need a pinned virtual environment (see `.env.example`).

## Quickstart

### One-click (desktop)
- **Windows:** double-click `start.bat` - checks Node.js, prepares `.env`, installs dependencies if needed, starts the server, and opens `http://localhost:3000`.
- **Linux / macOS:** `./start.sh`
- Both launchers call `npm run pc` (`scripts/run-pc.ts`), which polls `/api/health` and opens the default browser automatically.

### Terminal / npm
```bash
npm install          # install dependencies

npm run pc           # PC launcher (dev server + auto-open browser)
npm run pc:prod      # PC launcher against a production build

# or run the server directly
npm run dev          # tsx server.ts (dev middleware)
npm start            # tsx server.ts
npm run start:prod   # vite build + NODE_ENV=production server
```

### Docker
```bash
docker compose up --build
```
Then open [http://localhost:3000](http://localhost:3000). The compose file sets `VITE_REAL_INTERNET=false` (offline/air-gapped) and persists `data/` in a named volume. A separate `Dockerfile.study` / `docker-compose.study.yml` builds the research variant.

### Configuration
Copy `.env.example` to `.env`. Key settings:

- `PORT` (default `3000`), `NODE_ENV`.
- `VITE_REAL_INTERNET` / `REAL_INTERNET` - external provider access on/off; when off, the calibrated regional analytical model is used with explicit provenance (`confidence: "analytical_estimate"`).
- Production auth: `JWT_SECRET` / `JWT_ISSUER` / `JWT_AUDIENCE` / `JWT_MAX_TTL_SECONDS`, or gateway-only `INTERNAL_GATEWAY_SECRET`; plus `TRUST_PROXY`, `JSON_BODY_LIMIT`.
- `POST /api/v1/research/run` is public and rate-limited. It does **not** require a token or honor legacy research enable flags. Use deployment-level access controls for private workloads. Set `PVLIB_PYTHON` and, for the optional reference engines, `PVLIB_REFERENCE_PYTHON`. Advertised capabilities are not runtime health checks.
- `POST /api/v1/research/data/review` still requires `EXTERNAL_DATA_ENABLED=true` and authenticated identity. The Python SDK still requires a token and explicit opt-in.

Never commit real secrets. `SOLARPV_DB_FILE` overrides the persistence snapshot path.

## Verification

```bash
npm run lint          # tsc --noEmit (client + node) AND eslint src/
npm run build         # vite production build
npm test              # core subsystem + benchmark tests
npm run test:smoke    # in-memory integration smoke test (not browser E2E)
npm run test:coverage # c8 coverage over src/engine/core
```

Focused suites live in `package.json`, for example `test:study`, `test:study:python`, `test:physics-reference-gate`, `verify:physics-reference-gate`, `test:foundation`, `test:portfolio`, `test:cad:independent`, `test:uq:*`, `test:browser`, `test:ui`, `test:recovery`, `verify:exports`, `test:remaining`, `test:gateway` and more. Run them as applicable to a change. Smoke tests are in-memory integration, not end-to-end browser coverage.

CI (`.github/workflows/ci.yml`) additionally runs: a standalone production-container smoke test, independent DXF/GEOS CAD verification, the physics model registry and independent reference gate, and the build/test matrix on Node 20 / 22 / 24. Additional acceptance workflows cover foundation, UQ, operating platforms and phase-6 security. Never merge with a red gate; a green component gate does not by itself constitute whole-model validation.

[Operating-platform checks](.github/workflows/operating-platforms.yml) target **Chromium on Windows and Linux**. Both platforms run `test:operating:browser` and `test:physical:browser` against a production build. CI uses system Chrome or Edge on Windows and bundled Chromium on Linux. Safari and Playwright WebKit are outside the acceptance scope; references in historical audit records describe earlier runs.

## Documentation

- **ADRs:** `docs/adr/` - 59 Architecture Decision Records covering computational strategy, bifacial view factor, backtracking, map-provider rejection, climate-hub removal, salt corrosion, foundation module sharing, UI design system, mobile responsiveness, tracker fixtures, thermal/uncertainty boundaries, soil-strength contracts, POA v2 and solar-position request contracts, typed telemetry, and more.
- **Architecture:** `docs/architecture/TECHNICAL_SPECIFICATION.md` and appendices. These describe a **future, out-of-tree** .NET 8 MAUI + Blazor Hybrid + Rust + PostgreSQL + gRPC roadmap that is **not** implemented here.
- **Feature specs:** `docs/features/` (many bilingual, Persian-first).
- **Engineering guides:** `docs/guides/` - annual thermal screening, bounded reference diode, financial UQ policy, Iranian economic policy, scalar transposition, simple-LCOE assessment, single-diode validation.
- **Operations & maintenance:** `docs/operations/` (catalog persistence, offline/updates, provider rate limiting) and `docs/maintenance/` (verification inventory, remaining remediation plan).
- **Audit evidence:** `docs/audit/` and `docs/evidence/`.
- **Status:** `docs/STATUS-RFC-3.0.md` (auto-generated summary; refresh with `npm run sync-docs`).
- **Release history:** `RELEASE_NOTES.md` and `CHANGELOG.md`.

## Engineering scope and limitations

- **Thermal derate** mounting-offset assumptions are unvalidated screening inputs.
- **Soil strength:** unsupported provider soil textures fail explicitly and are negatively cached (30 s, 128 entries). Provider network failures may return estimated analytical soil values (`estimatedFromGlobalModel`, `isSoilLive:false`) that remain design-ineligible. Nothing in the app establishes structural suitability or construction approval.
- **POA v2** (`/api/v2/solar/poa`) and **solar position v2** (`/api/v2/solar/position`) are explicit request contracts (explicit Unix seconds or milliseconds, no unit guessing) - not independent physical validation. The v1 routes remain available.
- **Tracker provenance** is split: legacy tracker headers/fixtures cite pvlib 0.16.1, while newer pinned component-geometry fixtures use pvlib 0.13.1. Do not conflate them; neither is whole-model certification.
- **Bifacial** stored targets are retired/unverified and surface as warnings; output is never tuned to turn them green.
- **Financial/annual-energy research adoption** is gated: temporal coverage and project-context matching are required before research results enter product inputs.
- The remediation program is ongoing; see `docs/maintenance/remaining-remediation-plan.md`.

## Operating rules for contributors

See [AGENTS.md](AGENTS.md) and the skills under `skills/` before changing numerical engines, `src/App.tsx` or `server.ts`:

- Preserve shared contracts in `src/engine/core/` (thermal, solar geometry, electrical / structural / financial / physical-loss contracts) over parallel implementations.
- Record the governing equation/source and edition for formula changes; ship fixtures with units, tolerances and provenance. Distinguish physical law, empirical model, and internal heuristic.
- Do not invent manufacturer coefficients, licensed clause numbers, or adopt research into financial/annual-energy inputs without the registered gates.
- Keep side effects (network, storage, clock, randomness) out of pure numerical leaves.
- Update `CHANGELOG.md` and, where relevant, add a decision record under `docs/adr/`.

## License

No top-level `LICENSE` file is present in this repository. Refer to the repository owner (`hajianamir/solarpv-studio`) for licensing terms.
