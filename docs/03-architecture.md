# Architecture

## Overview

QPrint Zero is a **three-surface system** with a cloud backend acting as a broker between a customer's phone and a shop's PC. The customer never talks directly to the shop. The shop never needs inbound network access. The cloud holds state just long enough to route a print job, then forgets the document.

| Surface | Runs On | Language/Runtime | Responsibility |
|---|---|---|---|
| **Customer PWA** | Customer's mobile browser | Next.js (React) | QR landing, upload, corner detection, preview, price display, job submission |
| **Cloud Backend** | Suga (container host) | Node.js | REST API, WebSocket hub, job broker, presigned URL issuer, auth |
| **Local Print Agent** | Shop's Windows PC | Node.js | WebSocket client, file download, silent printing, receipt printing, heartbeat |
| **Owner Portal** | Owner's browser | Next.js (same app as PWA) | Dashboard, sales, job history, printer status, QR management |

## System Overview

```mermaid
flowchart TB
    subgraph Customer["Customer Side"]
        Phone["📱 Customer Phone<br/>(any mobile browser)"]
    end

    subgraph Cloud["Cloud (Free Tier)"]
        Frontend["Vercel<br/>Next.js PWA + Admin"]
        Backend["Suga<br/>Node.js API + WebSocket"]
        Redis["Redis Cloud<br/>Job State (ephemeral)"]
        PG["Supabase Postgres<br/>Transactions (permanent)"]
        R2["Cloudflare R2<br/>File Storage (ephemeral)"]
    end

    subgraph Shop["Shop Side"]
        PC["🖥️ Shop PC<br/>Local Print Agent"]
        Printer["🖨️ Document Printer"]
        Receipt["🧾 Receipt Printer"]
    end

    Phone -- "① scan QR" --> Frontend
    Phone -- "② upload via presigned URL" --> R2
    Frontend -- "③ API calls" --> Backend
    Backend -- "job state" --> Redis
    Backend -- "transaction record" --> PG
    Backend -- "④ push job over WebSocket" --> PC
    PC -- "⑤ fetch file" --> R2
    PC -- "⑥ print document" --> Printer
    PC -- "⑦ print receipt" --> Receipt
    PC -- "⑧ PRINT_COMPLETED" --> Backend
    Owner["👤 Owner Browser"] -- "⑨ magic link login" --> Frontend
```

**Key property:** The only connection from the shop to the cloud is **one outbound WebSocket**. No inbound ports. No public IP. No firewall configuration.

## Print Job Sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer Phone
    participant F as Next.js Frontend
    participant B as Backend (Suga)
    participant R as Redis
    participant S as Cloudflare R2
    participant P as Supabase Postgres
    participant A as Local Agent
    participant PTR as Printer

    C->>F: Scan QR → /s/{shopId}
    F-->>C: PWA loads
    C->>F: Select file
    F->>B: POST /api/uploads/presign
    B-->>F: presigned R2 URL
    F->>S: PUT file (encrypted)
    S-->>F: 200 OK
    F->>C: Corner detection (OpenCV.js, client)
    C->>F: Adjust corners, select format
    F->>B: POST /api/jobs (with format + idempotency key)
    B->>B: Calculate price (server-side)
    B->>R: SET job:{id} status=PRICED
    B-->>F: jobId + price
    F-->>C: Show price, "Confirm & Print"
    C->>F: Confirm
    F->>B: POST /api/jobs/{id}/confirm
    B->>R: SET job:{id}:claim (SETNX, 60s TTL)
    B->>A: push job over WebSocket
    A->>A: Verify SETNX claim won
    A->>S: GET file from R2
    A->>PTR: Spool document
    A->>PTR: Spool receipt
    A->>B: PRINT_COMPLETED
    B->>P: INSERT INTO jobs (transaction record)
    B->>S: DELETE object (v1.1)
    B-->>F: job completed
    F-->>C: "Done. Pay ₹10 at counter."
```

**What to notice:**
- The file upload goes **directly from phone to R2** via presigned URL. It never touches the Suga backend.
- The `SETNX` claim is atomic. If the agent reconnects and retries, it cannot win twice.
- The PostgreSQL write happens **after** printing. If PostgreSQL is temporarily down, the print still happened — the agent retries the write.

## Job State Machine

```mermaid
stateDiagram-v2
    [*] --> UPLOADED: file in R2
    UPLOADED --> PRICED: format selected, price calculated
    PRICED --> AWAITING_CASH: user taps Confirm
    AWAITING_CASH --> DISPATCHED: backend pushes over WebSocket
    DISPATCHED --> PRINTING: agent claims job (SETNX)
    PRINTING --> COMPLETED: spooler accepts
    PRINTING --> FAILED: 2 retries exhausted
    AWAITING_CASH --> EXPIRED: 15-min TTL
    DISPATCHED --> EXPIRED: 15-min TTL
    PRINTING --> EXPIRED: 15-min TTL (agent never reports back)
    FAILED --> [*]
    COMPLETED --> [*]
    EXPIRED --> [*]
```

**Implementation:** Each state is a class implementing a `JobState` interface with `onDispatch()`, `onPrintSuccess()`, `onPrintFailure()`, `onExpire()`, `onCancel()`. Illegal transitions throw at construction time.

## Database ER Diagram

```mermaid
erDiagram
    SHOPS ||--o{ PRICING_RULES : has
    SHOPS ||--o{ AGENTS : has
    SHOPS ||--o{ JOBS : has

    SHOPS {
        uuid id PK
        text name
        text address
        text phone
        text owner_email UK
        text qr_token UK
        timestamptz created_at
    }

    PRICING_RULES {
        uuid id PK
        uuid shop_id FK
        text paper_size
        text color_mode
        numeric per_page_rate
        numeric duplex_discount
    }

    AGENTS {
        uuid id PK
        uuid shop_id FK
        text machine_id
        text version
        text printer_name
        text printer_status
        timestamptz last_heartbeat
    }

    JOBS {
        uuid id PK
        uuid shop_id FK
        text status
        int pages
        int copies
        text color_mode
        text paper_size
        numeric amount
        text failure_reason
        timestamptz created_at
        timestamptz completed_at
    }
```

**What is NOT in the database:** document content, customer identity, customer phone, file path. Only transaction metadata.

## Component Responsibilities

### Customer PWA (Next.js on Vercel)

| Does | Does NOT do |
|---|---|
| Load mobile-first portal at `/s/{shopId}` | Store any document content after upload |
| Upload file to R2 via presigned URL | Know the price until server calculates it |
| Run OpenCV.js for corner detection | Trust client-side price calculation |
| Render live preview | Access other shops' data |
| Submit job with idempotency key | Require user login |
| Display receipt confirmation | Store cookies beyond 24h |

### Backend (Node.js on Suga)

| Does | Does NOT do |
|---|---|
| Issue presigned R2 URLs | Store document bytes on its own disk |
| Calculate price server-side | Trust client-supplied price |
| Store job state in Redis | Store document content in Redis |
| Dispatch jobs over WebSocket | Hold inbound ports open for agents |
| Write transaction records to PostgreSQL | Store customer identity |
| Generate QR PNGs | Serve as a static file host |
| Validate agent JWT on every connect | Allow agents from one shop to see another's jobs |
| Rate-limit job creation | Cache document content |

### Local Agent (Node.js on shop PC)

| Does | Does NOT do |
|---|---|
| Maintain outbound WebSocket | Open any inbound port |
| Verify SETNX claim before printing | Accept jobs not signed for its shop |
| Download file from R2 | Store files locally after print |
| Render to PDF | Modify document content |
| Send to OS spooler silently | Show confirmation dialogs |
| Print ESC/POS receipt | Trust job data from backend without verification |
| Send heartbeat every 30s | Survive without internet (queues while offline) |
| Auto-reconnect on network drop | Duplicate print on reconnect (idempotency) |

### Owner Portal (Next.js on Vercel)

| Does | Does NOT do |
|---|---|
| Magic-link auth via Supabase | Store or require passwords |
| View own shop's data only (RLS) | See other shops' data even with URL guess |
| View sales, jobs, printer status | Edit historical job records |
| Regenerate QR token | Access customer identities (never stored) |
| Pair new agents | Access document content |

## Data Flow — What Lives Where

| Data | Where | Lifetime |
|---|---|---|
| Document file | Cloudflare R2 | Until deleted (v1.1) or TTL expiry (15 min) |
| Job state (status, claim) | Redis | 15 minutes (TTL) |
| Transaction record | PostgreSQL | Forever |
| Shop metadata | PostgreSQL | Forever |
| Agent JWT | Agent config file | Until revoked |
| Owner session | Browser cookie + Supabase | 1 hour (refreshable) |
| QR token | PostgreSQL (`shops.qr_token`) | Until regenerated |
| Pairing code | Redis | 15 minutes |

**The rule:** Document content is ephemeral. Everything else is permanent or session-scoped.

## Architectural Decisions

| # | Decision | Alternatives Considered | Rationale | Trade-off |
|---|---|---|---|---|
| 1 | **WebSocket** for job dispatch | HTTP polling, Server-Sent Events | Instant push (<500ms), single persistent connection, no firewall config | Requires always-on host (rules out Vercel for backend) |
| 2 | **Redis** for ephemeral job state | PostgreSQL, in-memory only | Atomic SETNX, TTL-based expiry, sub-ms reads | Not durable; but we want ephemeral state |
| 3 | **PostgreSQL** for transactions | Redis only, SQLite | ACID, SQL aggregations, RLS for multi-tenancy | Requires separate service |
| 4 | **Static QR code** per shop | Dynamic QR per session | Usability (no refresh), owner prints once | Mitigated by per-IP rate limiting; regeneration available |
| 5 | **Client-side OpenCV.js** for corner detection | Server-side OpenCV | 0.5–1.5s vs 2–4s round-trip; no server CPU cost | Limited to phone CPU; server fallback for hard cases |
| 6 | **No customer accounts** | Email/phone login | Zero friction, no PII liability, faster flow | Cannot track customer history; acceptable for use case |
| 7 | **Presigned URLs** for uploads | Multipart upload to backend | File never touches backend disk; scales independently | Requires correct CORS config on R2 |
| 8 | **Supabase** (Postgres + Auth + RLS) | Neon + Auth.js, custom auth | One service, free tier, RLS built-in, magic link support | Vendor lock-in; migration path documented in `06-deployment-guide.md` |
| 9 | **Magic link auth** | Passwords, OAuth | No password breach risk, no reset flows, minimal UX | Requires reliable email delivery (Supabase handles) |
| 10 | **Atomic claim via Redis SETNX** | Database lock, distributed mutex | Simplest primitive that solves the double-print problem | 60s TTL window — very long jobs need explicit renewal |
| 11 | **Monorepo with pnpm workspaces** | Three separate repos | Shared types, atomic commits across surfaces, one CI | Larger repo; mitigated by pnpm's disk efficiency |
| 12 | **Conventional Commits** | Free-form commits | Enables future changelog automation, clear history | Slight discipline overhead |
| 13 | **Next.js on Vercel** for frontend | Self-hosted Next.js | Free tier, zero config deploy, edge CDN | Cannot host WebSocket server (backend is separate on Suga) |
| 14 | **Cash-only v1, no payment gateway** | Integrate Razorpay/Stripe from day one | Validates core workflow faster; receipt is the physical contract | Revenue tracking is manual reconciliation until v2 |

## External Integrations

| Service | Purpose | Free Tier | Failure Mode |
|---|---|---|---|
| **Suga** | Backend + WebSocket host | 0.5 vCPU, 1 GB RAM | Fallback: Render + keepalive cron |
| **Vercel** | Next.js frontend | 100 GB bandwidth | Static fallback: Netlify |
| **Cloudflare R2** | File storage | 10 GB, zero egress | Fallback: Backblaze B2 (10 GB free) |
| **Redis Cloud** | Job state | 30 MB | Fallback: Upstash free |
| **Supabase** | PostgreSQL + Auth | 500 MB DB, 50k MAU | Fallback: Neon + Auth.js |
| **Cloudflare** | DNS + SSL | Free | Fallback: any registrar |

Every external dependency has a documented fallback. No single point of failure blocks the project.

## Security Architecture (Summary)

Detailed in `docs/08-security-model.md`. Key points:

1. **Uploads use presigned URLs** — file never touches backend disk.
2. **Prices calculated server-side** — client cannot tamper.
3. **Agent JWT bound to `shop_id`** — cross-shop dispatch impossible.
4. **Redis SETNX atomic claim** — duplicate prints impossible under normal failure modes.
5. **Idempotency keys** — double-tap cannot create duplicate jobs.
6. **Row-Level Security in Supabase** — owner A cannot query shop B even with URL guess.
7. **Magic link auth** — no passwords to breach.
8. **Rate limiting per IP and per QR token** — prevents flooding.

## Failure Modes and Recovery

| Failure | Detection | Recovery |
|---|---|---|
| Agent crashes mid-print | Job stuck in `PRINTING` > 60s | Claim TTL expires; another attempt can claim |
| Agent prints then WS drops | Job stuck in `PRINTING` | Agent re-sends `PRINT_COMPLETED` on reconnect (idempotency) |
| Backend restarts mid-dispatch | Job in `DISPATCHED` with no claim | Agent queries for missed `DISPATCHED` on reconnect |
| Redis unavailable | Backend cannot SETNX | Fail-closed: reject job, notify customer |
| PostgreSQL unavailable | Cannot write transaction | Print proceeds; agent retries write 3× with backoff; logs locally if still failing |
| R2 unavailable | Cannot upload or download | Fail-closed: reject job before confirming |
| Printer offline | Spooler query returns offline | Agent reports `PRINTER_NOT_READY`; portal shows warning |
| Duplicate WebSocket from same agent | Second connection same machine_id | Backend closes old connection, keeps newest |
| Malicious QR flood | Rate limit hit | Return 429; customer sees "Too many requests, wait 1 minute" |

## Deployment Architecture

```mermaid
flowchart LR
    subgraph Dev["Developer Machine (Windows)"]
        Code["VS Code<br/>pnpm workspace"]
        Git["Git"]
    end

    subgraph Remote["Cloud"]
        GH["GitHub<br/>MohammedAskee/qprint-zero"]
        VC["Vercel<br/>auto-deploy on push"]
        SG["Suga<br/>deploy via CLI"]
    end

    Code -- "commit + push" --> Git
    Git --> GH
    GH -- "webhook" --> VC
    GH -- "manual deploy" --> SG
```

**Why manual deploy for backend?** Suga does not support GitHub auto-deploy on free tier. Backend deploy uses `suga deploy` CLI. Frontend deploys automatically via Vercel.

## Free-Tier Composition

Every layer runs on a **$0 free tier**:

| Layer | Service | Limit | Usage at 500 jobs/month |
|---|---|---|---|
| Backend + WS | Suga | 0.5 vCPU, 1 GB RAM | ~5% utilization |
| Frontend | Vercel | 100 GB bandwidth | ~2 GB/month |
| Storage | R2 | 10 GB | <100 MB (files deleted) |
| Job state | Redis Cloud | 30 MB | <1 MB |
| DB | Supabase | 500 MB | <10 MB |
| Auth | Supabase | 50k MAU | 1 shop owner |

**Total cost per shop:** $0–$20/month depending on scale. The architecture is designed to stay on free tiers indefinitely for a single-shop deployment.

## Open Architectural Questions

These are not blockers for v1 but should be documented for future:

1. **Multi-shop support** — Currently `agents` table has `shop_id`. To support one owner with 2 shops, we need a `shop_members` join table. Deferred to v2.
2. **Offline-first PWA** — If shop internet drops, can the PWA queue jobs? Not in v1. Documented for v1.2.
3. **File deletion** — v1 uses TTL only. v1.1 adds explicit delete on `PRINT_COMPLETED`. R2 lifecycle rule is the safety net.
4. **Pricing rule versioning** — Current schema has one `pricing_rules` row per (paper_size, color_mode). To support historical pricing, add `effective_from` column. Deferred to v1.1.
5. **Migration off Suga** — If Suga changes free tier, the backend is a standard Node.js app; migration to Render/Fly/Railway is a Dockerfile change. Documented in `06-deployment-guide.md`.

## Summary

QPrint Zero is built on **four foundational principles**:

1. **No inbound network configuration** — shop PC connects out, cloud pushes down. Works in any shop with internet.
2. **Document content is ephemeral** — file exists only as long as it takes to print. Transaction metadata is permanent.
3. **Fail-closed on security** — if auth, price, or decryption fails, the job is rejected. Never fall back to plaintext.
4. **Free-tier-first** — every layer has a free tier and a documented fallback. No credit card required to ship v1.

Every code decision in subsequent phases traces back to this document. When in doubt, return here.