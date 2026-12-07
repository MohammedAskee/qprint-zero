# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial project structure (monorepo: apps/portal, apps/backend, apps/agent)
- Documentation skeleton (8 files)
- `docs/01-problem-statement.md` — pain points, cost, success criteria
- `docs/02-requirements.md` — 62 functional + 25 non-functional requirements with MoSCoW
- `docs/03-architecture.md` — system overview, sequence diagram, state machine, ER diagram, 14 architectural decisions
- `docs/diagrams/` folder placeholder
- `.gitignore`, `.env.example`, `LICENSE`, `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`
- Git, pnpm, Node.js configuration for Windows
- `docs/04-database-schema.md` — 4 tables, RLS policies, Prisma schema, 10 dashboard queries, Redis key schema, migration strategy, retention policy
- `docs/05-api-spec.md` — initial endpoint draft
- `docs/07-testing-strategy.md` — Week 1 architecture proof testing methodology
- Successfully deployed backend to Suga and verified WebSocket connectivity.
- Frontend Next.js scaffold (`apps/portal`) with Tailwind CSS v4 and mobile-first upload UI.
- CORS configuration on the backend to allow localhost and cross-origin requests.
- Client-side document scanner with dynamic aspect ratio wrapper.
- Zoom loupe for precise corner dragging on mobile.
- 3 image processing modes (Original, Clean, B&W) with adaptive shadow removal.

### Changed
- Project renamed from `printflow-zero` to `qprint-zero`

