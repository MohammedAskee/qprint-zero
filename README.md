# QPrint Zero

A zero-retention print automation system for local print shops. Customer scans a QR code, uploads from their phone, and the document prints without any employee interaction. The owner sees revenue on a web dashboard.

## Status
🚧 In active development — Week 1 of 8.

## Documentation
- [Problem Statement](docs/01-problem-statement.md) ✅
- [Requirements](docs/02-requirements.md) ✅
- [Architecture](docs/03-architecture.md) ✅
- [Database Schema](docs/04-database-schema.md) *(coming Day 4)*
- [API Spec](docs/05-api-spec.md) *(coming Week 2)*
- [Deployment Guide](docs/06-deployment-guide.md) *(coming Week 6)*
- [Testing Strategy](docs/07-testing-strategy.md) *(coming Week 5)*
- [Security Model](docs/08-security-model.md) *(coming Week 5)*

## Architecture At A Glance
[see docs/03-architecture.md for full details]

Customer Phone ──QR──> Next.js PWA ──API──> Node.js Backend (Suga)
                                                  │
                                                  ├──> Redis (job state)
                                                  ├──> Supabase (transactions)
                                                  ├──> Cloudflare R2 (files)
                                                  │
                                     WebSocket ───┴──> Local Print Agent
                                                              │
                                                              └──> Printer

## Tech Stack
- **Frontend:** Next.js, Tailwind, OpenCV.js
- **Backend:** Node.js, WebSocket, Redis, PostgreSQL (Supabase)
- **Agent:** Node.js, ESC/POS
- **Infrastructure:** Suga (backend), Vercel (frontend), Cloudflare R2 (storage), Supabase (DB + auth)

## License
MIT