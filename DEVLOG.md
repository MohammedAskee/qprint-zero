# Development Log

## Week 1 (2026-12-06 to 2026-12-12)

### Day 1 — Project setup ✅
- Installed Node.js v26.10.0, Git 2.55.0, pnpm 12.23.0
- Created GitHub repo `printflow-zero`, then renamed to `qprint-zero`
- Cloned locally to `C:\Users\MohammedAskee\projects\qprint-zero`
- Created monorepo folder structure
- Added `.gitignore`, `.env.example`, `LICENSE`, `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`
- Initial commit pushed

### Day 2 — Requirements ✅
- Wrote `docs/01-problem-statement.md`
  - Defined 4 pain points: time, privacy, errors, invisibility
  - Cost table with measurable values
  - Success criteria for MVP pilot
  - Explicit out-of-scope list
- Wrote `docs/02-requirements.md`
  - 62 functional requirements using MoSCoW
  - 25 non-functional requirements across performance, reliability, security, cost, maintainability
  - Traceability matrix from pain points to requirements
  - MVP definition (v1.0 vs v1.1 vs v2)

### What's Next (Day 3)
- Write `docs/03-architecture.md`
- Include Mermaid diagrams (system overview, sequence, component responsibilities)
- Document architectural decisions table


### Day 3 — Architecture ✅
- Wrote `docs/03-architecture.md`
  - System overview (mermaid flowchart): 3 surfaces, 9 connections
  - Print job sequence (mermaid sequenceDiagram): 20-step happy path
  - Job state machine (mermaid stateDiagram): 6 states + 3 terminal
  - Database ER diagram (mermaid erDiagram): 4 tables
  - Component responsibility tables (does / does NOT do)
  - 14 architectural decisions with alternatives and trade-offs
  - Failure modes and recovery table (9 scenarios)
  - Deployment architecture diagram
  - Free-tier composition table
  - Open architectural questions (documented, not blocking)
- Created `docs/diagrams/.gitkeep`
- Updated `README.md` with architecture-at-a-glance
- Updated `CHANGELOG.md` with Unreleased section

### Key insight recorded
The most important property: **the shop PC makes one outbound WebSocket connection**. No inbound ports, no public IP, no firewall config. This is what makes the system deployable in any shop with internet.

### What's Next (Day 4)
- Write `docs/04-database-schema.md`
- Include full SQL for all 4 tables with constraints and indexes
- RLS policies for multi-tenancy
- Common query patterns for owner dashboard


### Day 4 — Database schema ✅
- Wrote `docs/04-database-schema.md`
  - 4 tables: `shops`, `pricing_rules`, `agents`, `jobs`
  - Full SQL with CHECK constraints, foreign keys, indexes, and `ON DELETE` rules
  - Row-Level Security policies for all 4 tables
  - `owned_shop_ids()` helper function for RLS
  - Prisma schema mirroring the SQL
  - Redis key schema for ephemeral state (8 key patterns)
  - 6 dashboard queries for owner portal
  - Migration strategy (Prisma Migrate, never edit committed migrations)
  - Seed data for local development
  - Backup and retention policy
- Key insight: `jobs` table is append-only. Owner has SELECT-only RLS. Backend inserts via service role. Even a compromised owner session cannot falsify revenue.
- Key insight: No column exists for document content. The schema itself enforces zero-retention.

### What's Next (Day 5)
- Set up free accounts: Suga, Cloudflare R2, Redis Cloud
- Deploy the WebSocket proof-of-concept (the critical architecture test)
- This is the most important day of Week 1

### Day 5 — Architecture proof ✅
- Created free accounts: Suga (backend), Cloudflare R2 (deferred), Redis Cloud (connection string acquired).
- Built minimal WebSocket server in `apps/backend/src/server.js`.
- Deployed to Suga successfully. 
- Fixed a 503 error by updating Suga's `SUGA_PUBLIC_TARGET_PORT` from 80 to 8080.
- Verified `/health` endpoint returns `{"status":"ok"}`.
- Verified WebSocket connection from local Windows machine to Suga using `test-client.mjs`.
- **ARCHITECTURE PROVEN.** The outbound WebSocket pattern works perfectly.

### Day 6 — Frontend Scaffold & Upload UI ✅
- Scaffolded Next.js app in `apps/portal` using TypeScript, Tailwind, and App Router.
- Built the mobile-first customer upload UI (drag-and-drop/file picker, file preview, action buttons).
- Resolved Tailwind CSS v4 import warnings (`@import "tailwindcss"`).
- Connected frontend to the live Suga backend via `.env.local`.
- **Deployed a new Suga instance in the US Central (Iowa) region** for better latency/stability.
- Fixed browser CORS issues by adding `Access-Control-Allow-Origin: *` to the Node.js HTTP server.
- Verified end-to-end HTTP connection: Frontend successfully fetches `/health` from the cloud backend.

### Day 7 — Advanced Document Scanner ✅
- Built a custom client-side document scanner (CamScanner equivalent) with ZERO heavy dependencies.
- Implemented dynamic aspect-ratio container sizing so the bounding box perfectly maps to the image pixels.
- Added 4 draggable corner handles with `setPointerCapture` for mobile touch support.
- Added a 3x Zoom Loupe that dynamically follows the user's finger without leaving the container bounds.
- Implemented 3 print modes in `scanner.ts`:
  1. Original (Color)
  2. Clean (White Background Stretch)
  3. B&W (Bradley's Adaptive Thresholding for shadow removal)
- Fixed React "Cannot access refs during render" warnings.
- UI handles constraints allow dragging slightly outside the image bounds (20px margin) so edge corners are easily selectable.

### Day 8 — Real Upload Pipeline ✅
- Set up Supabase Storage (private bucket `documents`, 10MB limit, strict MIME types).
- Updated backend to receive multipart form data using `busboy`.
- Implemented secure Supabase Secret API Key authentication on the backend.
- Added `POST /api/upload` endpoint which uploads the file to Supabase and returns a 15-minute signed URL.
- Wired the frontend `handleUpload` to send the cropped image to the Suga backend.
- **Major Bug Fix:** Replaced the 4-triangle Canvas warp logic (which caused "sliced pie" black gaps) with a bulletproof bounding-box crop and single-pass `drawImage`.
- Verified end-to-end success: Phone image -> OpenCV Crop -> Suga Backend -> Private Supabase Bucket.
- **Security Win:** No secrets are exposed in the frontend. The private bucket ensures files cannot be accessed without the signed URL.