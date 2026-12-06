# Database Schema

**Database:** PostgreSQL 15 (via Supabase)  
**ORM:** Prisma (TypeScript client generated from schema)  
**Migration tool:** Prisma Migrate  
**Multi-tenancy:** Row-Level Security (RLS) in Supabase

## Design Principles

1. **Transaction metadata is permanent. Document content is ephemeral.** The `jobs` table stores what was printed and how much it cost. It never stores the file.
2. **No customer PII.** No name, phone, email, IP, or device fingerprint is stored against a job.
3. **Every table is scoped to a `shop_id`** and protected by RLS.
4. **All money is `NUMERIC(10,2)`** — never `FLOAT`. Floats lose precision on currency.
5. **All timestamps are `TIMESTAMPTZ`** — never `TIMESTAMP`. Timezone bugs in production are silent and expensive.
6. **No auto-increment integers.** All primary keys are `UUID` — safer for distributed systems and prevents enumeration attacks.
7. **`NULL` is explicit and meaningful.** A `completed_at` of `NULL` means "not yet completed." Never use sentinel values like `0` or `'0000-00-00'`.

## Tables

### `shops`

The tenant table. One row per print shop. Every other table references this.

```sql
CREATE TABLE shops (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
    address         TEXT,
    phone           TEXT CHECK (phone IS NULL OR phone ~ '^\+?[0-9]{7,15}$'),
    owner_email     TEXT NOT NULL UNIQUE CHECK (owner_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    qr_token        TEXT NOT NULL UNIQUE CHECK (length(qr_token) >= 16),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_shops_owner_email ON shops(owner_email);
CREATE INDEX idx_shops_qr_token ON shops(qr_token);

COMMENT ON COLUMN shops.owner_email IS 'Supabase Auth email. Links owner to shop.';
COMMENT ON COLUMN shops.qr_token IS 'Embedded in QR URL. Regenerating invalidates old QR stickers.';
COMMENT ON COLUMN shops.phone IS 'E.164 format recommended. Optional.';
```

### `pricing_rules`

One row per (shop, paper_size, color_mode) combination. The backend looks up the matching row when calculating price.

```sql
CREATE TABLE pricing_rules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id             UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    paper_size          TEXT NOT NULL CHECK (paper_size IN ('A4', 'A3', 'LETTER', 'LEGAL')),
    color_mode          TEXT NOT NULL CHECK (color_mode IN ('BW', 'COLOR')),
    per_page_rate       NUMERIC(10,2) NOT NULL CHECK (per_page_rate >= 0),
    duplex_discount     NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (duplex_discount BETWEEN 0 AND 100),
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (shop_id, paper_size, color_mode)
);

CREATE INDEX idx_pricing_rules_shop_active ON pricing_rules(shop_id) WHERE is_active = true;

COMMENT ON COLUMN pricing_rules.duplex_discount IS 'Percentage discount applied when duplex=true. 0 = no discount.';
COMMENT ON COLUMN pricing_rules.per_page_rate IS 'Price per single-sided page in the shop currency (e.g., INR).';
```

### `agents`

One row per paired agent (shop PC). An agent can reconnect many times; this row persists.

```sql
CREATE TABLE agents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id         UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    machine_id      TEXT NOT NULL,
    version         TEXT NOT NULL,
    printer_name    TEXT,
    printer_status  TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (printer_status IN ('ONLINE', 'OFFLINE', 'PAPER_JAM', 'OUT_OF_PAPER', 'UNKNOWN')),
    last_heartbeat  TIMESTAMPTZ,
    paired_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at      TIMESTAMPTZ,
    UNIQUE (shop_id, machine_id)
);

CREATE INDEX idx_agents_shop ON agents(shop_id);
CREATE INDEX idx_agents_heartbeat ON agents(shop_id, last_heartbeat DESC);

COMMENT ON COLUMN agents.machine_id IS 'Derived from hostname + MAC. Stable across reboots.';
COMMENT ON COLUMN agents.revoked_at IS 'Soft-delete. Revoked agents rejected on WebSocket connect.';
COMMENT ON COLUMN agents.printer_status IS 'Updated every 30s via heartbeat. Drives dashboard.';
```

### `jobs`

The transaction ledger. One row per print job that was actually printed. This is what the owner dashboard reads.

```sql
CREATE TABLE jobs (
    id              UUID PRIMARY KEY,
    shop_id         UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    agent_id        UUID REFERENCES agents(id) ON DELETE SET NULL,
    status          TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'FAILED', 'EXPIRED')),
    pages           INTEGER NOT NULL CHECK (pages > 0),
    copies          INTEGER NOT NULL DEFAULT 1 CHECK (copies > 0),
    color_mode      TEXT NOT NULL CHECK (color_mode IN ('BW', 'COLOR')),
    paper_size      TEXT NOT NULL CHECK (paper_size IN ('A4', 'A3', 'LETTER', 'LEGAL')),
    duplex          BOOLEAN NOT NULL DEFAULT false,
    amount          NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    currency        TEXT NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
    failure_reason  TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at    TIMESTAMPTZ,
    CHECK (status != 'FAILED' OR failure_reason IS NOT NULL),
    CHECK (status != 'COMPLETED' OR completed_at IS NOT NULL)
);

CREATE INDEX idx_jobs_shop_completed ON jobs(shop_id, completed_at DESC);
CREATE INDEX idx_jobs_shop_status ON jobs(shop_id, status);
CREATE INDEX idx_jobs_shop_date ON jobs(shop_id, date(completed_at));

COMMENT ON COLUMN jobs.id IS 'Same ID used in Redis during job lifecycle. Correlates ephemeral and permanent records.';
COMMENT ON COLUMN jobs.agent_id IS 'Nullable: agent may be deleted after shop closes. Job history survives.';
COMMENT ON COLUMN jobs.failure_reason IS 'Human-readable. Required when status=FAILED.';
```

## Relationships

```mermaid
erDiagram
    SHOPS ||--o{ PRICING_RULES : "has"
    SHOPS ||--o{ AGENTS : "has"
    SHOPS ||--o{ JOBS : "has"
    AGENTS ||--o{ JOBS : "prints (optional)"

    SHOPS {
        uuid id PK
        text name
        text owner_email UK
        text qr_token UK
    }
    PRICING_RULES {
        uuid id PK
        uuid shop_id FK
        text paper_size
        text color_mode
        numeric per_page_rate
    }
    AGENTS {
        uuid id PK
        uuid shop_id FK
        text machine_id
        text printer_status
        timestamptz last_heartbeat
    }
    JOBS {
        uuid id PK
        uuid shop_id FK
        uuid agent_id FK
        text status
        numeric amount
        timestamptz completed_at
    }
```

**Deletion rules:**
- Deleting a shop cascades to all its pricing_rules, agents, and jobs.
- Deleting an agent sets `jobs.agent_id = NULL` (job history survives).
- There is no hard-delete of jobs. Ever. The transaction ledger is append-only.

## Row-Level Security (RLS)

Every table has RLS enabled. Even if the application has a bug, the database enforces isolation.

```sql
-- Enable RLS on all tables
ALTER TABLE shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

-- Helper function: returns the shop IDs owned by the current authenticated user
CREATE OR REPLACE FUNCTION owned_shop_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT id FROM shops WHERE owner_email = auth.email();
$$;

-- shops: owner sees only their own shop
CREATE POLICY shops_owner_select ON shops
    FOR SELECT USING (owner_email = auth.email());

CREATE POLICY shops_owner_update ON shops
    FOR UPDATE USING (owner_email = auth.email())
    WITH CHECK (owner_email = auth.email());

-- pricing_rules: owner sees/edits only their shop's rules
CREATE POLICY pricing_rules_owner_all ON pricing_rules
    FOR ALL USING (shop_id IN (SELECT * FROM owned_shop_ids()))
    WITH CHECK (shop_id IN (SELECT * FROM owned_shop_ids()));

-- agents: owner sees only their shop's agents
CREATE POLICY agents_owner_select ON agents
    FOR SELECT USING (shop_id IN (SELECT * FROM owned_shop_ids()));

-- jobs: owner sees only their shop's jobs. No INSERT/UPDATE/DELETE for owners.
CREATE POLICY jobs_owner_select ON jobs
    FOR SELECT USING (shop_id IN (SELECT * FROM owned_shop_ids()));
```

**Critical design decision:** Owners have **no INSERT/UPDATE/DELETE** policy on `jobs`. They can only read. The backend inserts jobs using the **service role key**, which bypasses RLS. This means even if an owner's session is compromised, they cannot tamper with the transaction ledger.

**What `auth.email()` returns:** Supabase sets the `auth.email()` JWT claim on every authenticated request. The policy maps email → shop → all dependent rows.

**Test protocol (do this in Week 5, not today):**
1. Create two test accounts: `a@test.com` and `b@test.com`.
2. Create shop A for `a@test.com`, shop B for `b@test.com`.
3. Log in as `a@test.com`. Query `SELECT * FROM jobs`. Should return only shop A's jobs, even when `WHERE shop_id = <shopB>` is explicitly supplied.
4. If any shop B row is returned, RLS is broken. Fix before proceeding.

## Prisma Schema

The SQL above is the source of truth. This Prisma schema mirrors it for the TypeScript client.

```prisma
// apps/backend/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Shop {
  id           String         @id @default(uuid()) @db.Uuid
  name         String         @db.Text
  address      String?        @db.Text
  phone        String?        @db.Text
  ownerEmail   String         @unique @map("owner_email") @db.Text
  qrToken      String         @unique @map("qr_token") @db.Text
  createdAt    DateTime       @default(now()) @map("created_at") @db.Timestamptz
  updatedAt    DateTime       @updatedAt @map("updated_at") @db.Timestamptz
  pricingRules PricingRule[]
  agents       Agent[]
  jobs         Job[]

  @@index([ownerEmail])
  @@index([qrToken])
  @@map("shops")
}

model PricingRule {
  id              String   @id @default(uuid()) @db.Uuid
  shopId          String   @map("shop_id") @db.Uuid
  paperSize       String   @map("paper_size") @db.Text
  colorMode       String   @map("color_mode") @db.Text
  perPageRate     Decimal  @map("per_page_rate") @db.Decimal(10, 2)
  duplexDiscount  Decimal  @default(0) @map("duplex_discount") @db.Decimal(5, 2)
  isActive        Boolean  @default(true) @map("is_active")
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt       DateTime @updatedAt @map("updated_at") @db.Timestamptz
  shop            Shop     @relation(fields: [shopId], references: [id], onDelete: Cascade)

  @@unique([shopId, paperSize, colorMode])
  @@index([shopId])
  @@map("pricing_rules")
}

model Agent {
  id             String    @id @default(uuid()) @db.Uuid
  shopId         String    @map("shop_id") @db.Uuid
  machineId      String    @map("machine_id") @db.Text
  version        String    @db.Text
  printerName    String?   @map("printer_name") @db.Text
  printerStatus  String    @default("UNKNOWN") @map("printer_status") @db.Text
  lastHeartbeat  DateTime? @map("last_heartbeat") @db.Timestamptz
  pairedAt       DateTime  @default(now()) @map("paired_at") @db.Timestamptz
  revokedAt      DateTime? @map("revoked_at") @db.Timestamptz
  shop           Shop      @relation(fields: [shopId], references: [id], onDelete: Cascade)
  jobs           Job[]

  @@unique([shopId, machineId])
  @@index([shopId])
  @@map("agents")
}

model Job {
  id             String    @id @db.Uuid
  shopId         String    @map("shop_id") @db.Uuid
  agentId        String?   @map("agent_id") @db.Uuid
  status         String    @default("COMPLETED") @db.Text
  pages          Int
  copies         Int       @default(1)
  colorMode      String    @map("color_mode") @db.Text
  paperSize      String    @map("paper_size") @db.Text
  duplex         Boolean   @default(false)
  amount         Decimal   @db.Decimal(10, 2)
  currency       String    @default("INR") @db.Text
  failureReason  String?   @map("failure_reason") @db.Text
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz
  completedAt    DateTime? @map("completed_at") @db.Timestamptz
  shop           Shop      @relation(fields: [shopId], references: [id], onDelete: Cascade)
  agent          Agent?    @relation(fields: [agentId], references: [id], onDelete: SetNull)

  @@index([shopId, completedAt(sort: Desc)])
  @@index([shopId, status])
  @@map("jobs")
}
```

**Note:** Prisma Migrate will generate the SQL from this schema. For the initial migration, the SQL in the "Tables" section above is what you will run. After that, all schema changes go through `prisma migrate dev --name <change>`.

## Redis Key Schema (Ephemeral State)

Redis holds job state **during** the job lifecycle. When a job reaches a terminal state (COMPLETED / FAILED / EXPIRED), the row is written to PostgreSQL and the Redis key is deleted (or expires via TTL).

| Key pattern | Value (JSON) | TTL | Purpose |
|---|---|---|---|
| `job:{id}` | `{ shopId, status, r2Key, pages, copies, colorMode, paperSize, duplex, amount, currency, createdAt }` | 15 min | Full job state during lifecycle |
| `job:{id}:claim` | `<agentId>` | 60 s | SETNX atomic claim to prevent duplicate prints |
| `job:{id}:printed` | `true` | 15 min | Idempotency marker: agent has already printed |
| `idem:{key}` | `<jobId>` | 30 s | Idempotency key from client (double-tap prevention) |
| `pair:{code}` | `{ shopId, createdAt }` | 15 min | Agent pairing code |
| `ratelimit:ip:{ip}` | `<count>` | 60 s | Per-IP rate limit counter |
| `ratelimit:qr:{qrToken}` | `<count>` | 3600 s | Per-QR-hour rate limit counter |
| `agent:ws:{shopId}` | `<agentId>` | (managed by socket) | Which agent is currently connected |

**Pattern:** Redis keys are namespaced by purpose. Never mix job state with rate limits with the same prefix.

## Common Queries (Owner Dashboard)

These are the queries the owner portal will run. They are `SELECT`-only — no aggregation tables needed at this scale.

### Today's revenue

```sql
SELECT
    COALESCE(SUM(amount), 0) AS revenue,
    COUNT(*)                 AS jobs,
    COALESCE(SUM(pages * copies), 0) AS pages
FROM jobs
WHERE shop_id = $1
  AND status = 'COMPLETED'
  AND completed_at >= CURRENT_DATE
  AND completed_at < CURRENT_DATE + INTERVAL '1 day';
```

### Last 7 days revenue (for chart)

```sql
SELECT
    date(completed_at) AS day,
    COALESCE(SUM(amount), 0) AS revenue,
    COUNT(*) AS jobs
FROM jobs
WHERE shop_id = $1
  AND status = 'COMPLETED'
  AND completed_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY date(completed_at)
ORDER BY day;
```

### Pages by color mode (this month)

```sql
SELECT
    color_mode,
    SUM(pages * copies) AS total_pages,
    COUNT(*) AS job_count
FROM jobs
WHERE shop_id = $1
  AND status = 'COMPLETED'
  AND completed_at >= date_trunc('month', CURRENT_DATE)
GROUP BY color_mode;
```

### Recent jobs (paginated)

```sql
SELECT
    id, status, pages, copies, color_mode, paper_size, duplex,
    amount, currency, failure_reason, created_at, completed_at
FROM jobs
WHERE shop_id = $1
  AND ($2::text IS NULL OR status = $2)
  AND ($3::timestamptz IS NULL OR completed_at >= $3)
ORDER BY created_at DESC
LIMIT $4 OFFSET $5;
```

### Failed jobs (last 7 days)

```sql
SELECT id, failure_reason, created_at
FROM jobs
WHERE shop_id = $1
  AND status = 'FAILED'
  AND created_at >= CURRENT_DATE - INTERVAL '7 days'
ORDER BY created_at DESC;
```

### Printer status

```sql
SELECT id, machine_id, printer_name, printer_status, version, last_heartbeat
FROM agents
WHERE shop_id = $1
  AND revoked_at IS NULL
ORDER BY last_heartbeat DESC NULLS LAST;
```

**All queries are scoped by `shop_id`. The RLS policy enforces this at the database level. Both layers of protection must exist.**

## Migration Strategy

**Tool:** Prisma Migrate.

**Rules:**
1. **Never edit a committed migration file.** Create a new migration instead.
2. **Never drop a column in production without a deprecation cycle.** Mark it unused, deploy, wait one week, then drop.
3. **Migrations run in CI before deploy** (`prisma migrate deploy` in the backend start script). No manual migration on production.
4. **Backup before migration.** Supabase free tier has daily backups; run `prisma migrate diff` to preview before executing.

**First migration (Day 4–5):** The SQL above is the first migration. Save it as `apps/backend/prisma/migrations/0001_init/migration.sql` when you scaffold the backend in Week 2.

## Seeding (Development Only)

For local development, seed one shop with pricing rules:

```sql
INSERT INTO shops (name, owner_email, qr_token)
VALUES ('Test Print Shop', 'test@qprint.local', 'dev-test-token-1234567890');

INSERT INTO pricing_rules (shop_id, paper_size, color_mode, per_page_rate, duplex_discount)
SELECT id, 'A4', 'BW', 2.00, 10 FROM shops WHERE owner_email = 'test@qprint.local';

INSERT INTO pricing_rules (shop_id, paper_size, color_mode, per_page_rate, duplex_discount)
SELECT id, 'A4', 'COLOR', 10.00, 10 FROM shops WHERE owner_email = 'test@qprint.local';

INSERT INTO pricing_rules (shop_id, paper_size, color_mode, per_page_rate, duplex_discount)
SELECT id, 'A3', 'BW', 4.00, 10 FROM shops WHERE owner_email = 'test@qprint.local';

INSERT INTO pricing_rules (shop_id, paper_size, color_mode, per_page_rate, duplex_discount)
SELECT id, 'A3', 'COLOR', 20.00, 10 FROM shops WHERE owner_email = 'test@qprint.local';
```

This seed file goes in `apps/backend/prisma/seed.sql`. It is **never** run against production.

## Backup and Recovery

| Layer | Method | Frequency | Retention |
|---|---|---|---|
| PostgreSQL | Supabase automated backups | Daily | 7 days (free tier) |
| Redis | None (ephemeral) | N/A | N/A — job state regenerates |
| R2 | None (files ephemeral) | N/A | N/A — files deleted after print |
| Source code | GitHub | Every push | Forever |

**Recovery drill:** In Week 6, simulate a database loss by restoring a Supabase backup into a new project. Confirm the owner can still log in and see their history. Document the recovery steps in `06-deployment-guide.md`.

## Data Retention

| Data | Retention | Rationale |
|---|---|---|
| `jobs` rows | Forever | Transaction ledger. Owner needs to see years of history. |
| `shops` rows | Forever (soft delete via `owner_email` archival in v2) | Business record |
| `pricing_rules` rows | Forever (inactive rows kept for audit) | Historical pricing |
| `agents` rows | Forever (revoked_at set on removal) | Audit trail of machine pairings |
| Redis keys | TTL-based (15 min max for job state) | Ephemeral by design |
| R2 objects | Deleted after print (v1.1) or TTL (v1) | Zero-retention by design |

**What is NEVER stored:** document content, customer identity, customer IP (beyond rate-limit window), customer device fingerprint, file paths.

## Summary

The schema is deliberately small — **4 tables, 1 SQL file, 1 Prisma schema, 10 queries**. It solves exactly the problems the owner has (see their revenue, their jobs, their printer) without storing anything that creates liability.

The design enforces three guarantees:

1. **Append-only jobs** — the transaction ledger can never be edited, only inserted. Even a compromised owner session cannot falsify revenue.
2. **RLS everywhere** — the database, not the application, guarantees cross-shop isolation.
3. **Ephemeral document content** — the database simply has no column for it. If a developer tries to add one in Week 4, this document is the record of why they must not.