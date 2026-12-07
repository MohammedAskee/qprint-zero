# API Specification

This document will define the REST and WebSocket APIs for the QPrint Zero backend. 

## Current Endpoints (Week 1)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check for uptime monitoring and container wake-up. |

## Planned Endpoints (Week 2+)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/uploads/presign` | Get a presigned URL for direct-to-R2 upload |
| POST | `/api/jobs` | Create a new print job (calculates price) |
| POST | `/api/jobs/:id/confirm` | Confirm job and dispatch to agent |
| POST | `/api/agents/pair` | Pair a local agent using a 6-digit code |
| WS | `/ws` | WebSocket connection for local agents |