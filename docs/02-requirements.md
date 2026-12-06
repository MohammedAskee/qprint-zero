# Requirements

This document uses **MoSCoW prioritization**:
- **Must** — required for v1 release; project fails without it
- **Should** — important, but not blocking v1
- **Could** — nice to have
- **Won't** — explicitly out of scope for v1

## Functional Requirements

### Customer Portal (PWA)

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Customer can scan QR code and land on mobile portal for the correct shop | Must |
| FR-02 | Customer can upload an image (JPEG/PNG) or PDF from their phone | Must |
| FR-03 | System auto-detects document corners and flattens image via perspective transform | Must |
| FR-04 | Customer can manually adjust detected corners before confirming | Must |
| FR-05 | Customer can select paper size (A4/A3) | Must |
| FR-06 | Customer can select color mode (B&W/Color) | Must |
| FR-07 | Customer can select number of copies | Must |
| FR-08 | Customer can select layout (single page / two-per-page for IDs) | Must |
| FR-09 | System displays live preview of formatted document | Must |
| FR-10 | System calculates price server-side (never trust client) | Must |
| FR-11 | Customer sees total price before confirming | Must |
| FR-12 | Customer can confirm and submit print job | Must |
| FR-13 | Customer cannot submit duplicate job by double-tapping (idempotency) | Must |
| FR-14 | Customer does not need to create an account or log in | Must |

### Print Agent (Shop PC)

| ID | Requirement | Priority |
|---|---|---|
| FR-15 | Agent maintains persistent WebSocket connection to cloud | Must |
| FR-16 | Agent receives print job over WebSocket | Must |
| FR-17 | Agent downloads file from cloud storage | Must |
| FR-18 | Agent renders file to print-ready PDF | Must |
| FR-19 | Agent prints silently (no confirmation dialog) via OS spooler | Must |
| FR-20 | Agent prints receipt (ESC/POS) with job ID, pages, amount due | Must |
| FR-21 | Agent claims job atomically before printing (no double print) | Must |
| FR-22 | Agent stores last N printed job IDs locally (idempotency) | Must |
| FR-23 | Agent reports PRINT_COMPLETED or PRINT_FAILED to backend | Must |
| FR-24 | Agent reconnects automatically after network drop (exponential backoff) | Must |
| FR-25 | Agent queries backend for missed DISPATCHED jobs on reconnect | Must |
| FR-26 | Agent queries printer status before accepting job | Must |
| FR-27 | Agent reports printer status to backend every 30 seconds (heartbeat) | Must |
| FR-28 | Agent starts automatically on PC boot (Windows Service / systemd) | Must |
| FR-29 | Agent pairs with shop via one-time 6-digit code from owner portal | Must |
| FR-30 | Agent rejects jobs not signed for its shop (JWT verification) | Must |

### Backend

| ID | Requirement | Priority |
|---|---|---|
| FR-31 | Backend serves customer PWA route `/s/{shopId}` | Must |
| FR-32 | Backend serves owner admin routes `/admin/*` (auth-gated) | Must |
| FR-33 | Backend issues presigned R2 URLs for uploads | Must |
| FR-34 | Backend stores job metadata in Redis during job lifecycle | Must |
| FR-35 | Backend writes completed jobs to PostgreSQL (transaction log) | Must |
| FR-36 | Backend dispatches jobs to correct agent over WebSocket | Must |
| FR-37 | Backend generates QR PNG for a shop | Must |
| FR-38 | Backend regenerates QR token on owner request (invalidates old QR) | Must |
| FR-39 | Backend validates agent JWT on WebSocket connect | Must |
| FR-40 | Backend rejects WebSocket connection if shop mismatch | Must |
| FR-41 | Backend rate-limits job creation per IP and per QR token | Must |
| FR-42 | Backend expires uncompleted jobs after 15 minutes (Redis TTL) | Must |
| FR-43 | Backend issues 6-digit pairing codes to owner (valid 15 min) | Must |
| FR-44 | Backend deletes R2 object on PRINT_COMPLETED | Should (v1.1) |
| FR-45 | Backend scans uploads with ClamAV | Should (v1.1) |

### Owner Portal

| ID | Requirement | Priority |
|---|---|---|
| FR-46 | Owner logs in via email magic link (no password) | Must |
| FR-47 | Owner can view dashboard: today's revenue, job count, pages | Must |
| FR-48 | Owner can view printer online/offline status | Must |
| FR-49 | Owner can view paginated job history (filterable by date, status) | Must |
| FR-50 | Owner can view sales chart (daily/weekly/monthly) | Must |
| FR-51 | Owner can export sales data to CSV | Should |
| FR-52 | Owner can download QR code as PNG | Must |
| FR-53 | Owner can regenerate QR token (invalidates old QR) | Must |
| FR-54 | Owner can pair an agent via 6-digit code | Must |
| FR-55 | Owner can configure pricing rules (per page rate) | Should (v1.1) |
| FR-56 | Owner can configure receipt header/footer text | Should (v1.1) |
| FR-57 | Owner can invite a second staff account (view-only) | Won't (v2) |

### Explicitly Out of Scope (v1)

| ID | Requirement | Priority |
|---|---|---|
| FR-58 | Payment gateway integration (UPI, cards) | Won't (v2) |
| FR-59 | Multi-shop support per owner | Won't (v2) |
| FR-60 | Native Android/iOS apps | Won't (v2) |
| FR-61 | Customer accounts or login | Won't |
| FR-62 | Kiosk hardware | Won't |

## Non-Functional Requirements

### Performance

| ID | Requirement | Target |
|---|---|---|
| NFR-01 | End-to-end system time (excluding human confirmation) | ≤ 6 seconds |
| NFR-02 | WebSocket job dispatch latency | < 500 ms |
| NFR-03 | Corner detection on mid-range Android phone | ≤ 1.5 seconds |
| NFR-04 | Owner dashboard first load | ≤ 2 seconds |
| NFR-05 | Customer PWA first load (cold cache) | ≤ 2 seconds |
| NFR-06 | Price calculation on server | < 200 ms |
| NFR-07 | Print success rate over 50-job test run | ≥ 95% |

### Reliability

| ID | Requirement | Target |
|---|---|---|
| NFR-08 | Duplicate prints from race conditions | 0 (zero tolerance) |
| NFR-09 | Agent reconnects after network drop | ≤ 30 seconds |
| NFR-10 | Agent survives PC reboot (auto-start) | 100% |
| NFR-11 | Jobs survive agent restart (retry on reconnect) | 100% |

### Security

| ID | Requirement | Target |
|---|---|---|
| NFR-12 | Cross-shop data isolation (RLS test with 2 accounts) | 100% |
| NFR-13 | Upload uses presigned URL (file never touches backend disk) | Always |
| NFR-14 | AES-256-GCM encryption at rest for document content | Always (v1: TTL only) |
| NFR-15 | Agent auth via signed JWT bound to shop_id | Always |
| NFR-16 | Magic link single-use, 10-minute expiry | Always |
| NFR-17 | No password storage anywhere | Always |
| NFR-18 | Fail-closed on decryption failure | Always |

### Cost

| ID | Requirement | Target |
|---|---|---|
| NFR-19 | Infrastructure cost per shop | ≤ $5/month (free tiers) |
| NFR-20 | No credit card required for initial deployment | Always |
| NFR-21 | PostgreSQL footprint for 500k jobs | ≤ 500 MB |

### Maintainability

| ID | Requirement | Target |
|---|---|---|
| NFR-22 | All commits follow Conventional Commits | 100% |
| NFR-23 | Every phase has documentation in `docs/` | 100% |
| NFR-24 | Test coverage for critical paths (dispatch, claim, idempotency) | ≥ 80% |
| NFR-25 | Code passes ESLint + Prettier on commit | 100% |

## Traceability Matrix

| Pain Point | Addressed By |
|---|---|
| Manual intake (time) | FR-01 through FR-14, FR-15 through FR-30 |
| Privacy | FR-44 (deletion), FR-13 (no customer accounts), NFR-13, NFR-14 |
| Errors | FR-03, FR-04, FR-09, FR-10 |
| Invisibility | FR-46 through FR-54 |

## MVP Definition

**v1.0 ships when:**
- All "Must" FRs are implemented
- All NFRs pass on a 50-job pilot
- Documentation is complete in `docs/`
- One shop can onboard, print, and view their dashboard without developer assistance

**v1.1 (post-MVP) adds:**
- FR-44 (delete file on completion)
- FR-45 (ClamAV)
- FR-51 (CSV export)
- FR-55, FR-56 (pricing/receipt config UI)

**v2 adds:**
- FR-58 (payment gateway)
- FR-59 (multi-shop)
- FR-60 (native apps)
- FR-57 (staff accounts)