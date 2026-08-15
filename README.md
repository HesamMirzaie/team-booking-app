# Team Booking System

A deliberately small internal booking application for learning production-oriented tRPC, TanStack Query, PostgreSQL, Drizzle, Zod, Better Auth, authorization, and concurrency control.

## What works

- Email/password authentication with Better Auth
- Organization membership and `OWNER` / `ADMIN` / `MEMBER` roles
- Tenant-safe resource listing and admin resource management
- Organization, filtered day, availability, and personal booking queries
- Create, edit, and cancel booking APIs
- A responsive dashboard, day calendar, booking form, personal history, and resource manager
- Half-open interval semantics (`[start, end)`)
- PostgreSQL-enforced protection from concurrent overlapping reservations
- Runtime validation, domain errors, tRPC translation, targeted cache invalidation, and optimistic cancellation
- Unit tests plus optional PostgreSQL authorization/overlap/concurrency integration tests

## Architecture

```text
┌─────────────────────────┐
│        React UI         │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│      tRPC Client        │
│   + TanStack Query      │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│      tRPC Router        │
│                         │
│ Validation              │
│ Authentication          │
│ Authorization           │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ Application Services    │
│                         │
│ Booking rules           │
│ Resource rules          │
│ Organization rules      │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│      Repositories       │
│       / Drizzle         │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│      PostgreSQL         │
│                         │
│ Constraints             │
│ Transactions            │
│ Concurrency guarantees  │
└─────────────────────────┘
```

The dependency direction is intentional:

```text
React → tRPC → services → repositories / Drizzle → PostgreSQL
```

- Routers validate transport input, establish identity/tenant context, and call a service.
- Services orchestrate permissions and domain rules without knowing about React or tRPC.
- Repositories contain tenant-scoped persistence queries, not business decisions.
- Domain errors are translated centrally to stable tRPC error codes. Raw database errors never reach the browser.

There are no generic base repositories, factories, or CRUD router generators. Explicit domain code is easier to trace in a learning project and keeps meaningful booking behavior visible.

## Booking invariant and concurrency

Two intervals overlap when:

```text
existing.starts_at < requested.ends_at
AND
existing.ends_at > requested.starts_at
```

This is a half-open interval: `[start, end)`. Therefore `10:00–11:00` and `11:00–12:00` are adjacent, not overlapping.

The service performs a conflict query first so an ordinary conflict gets a useful domain error. That query alone cannot guarantee correctness:

```text
request A: check → free ─┐
request B: check → free ─┼─ both could insert
```

PostgreSQL is the final authority. The SQL migration enables `btree_gist` and creates this partial exclusion constraint:

```sql
EXCLUDE USING gist (
  resource_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status = 'CONFIRMED');
```

Competing inserts or updates cannot both commit. PostgreSQL reports exclusion violation `23P01`; the service narrows that unknown error and converts it to `BookingConflict`, which tRPC exposes as `CONFLICT`. Cancelling changes the row out of the partial constraint, making its interval available again.

Alternatives include advisory locks, serializable transactions with retries, or locking one resource row per booking attempt. Those can work, but the exclusion constraint states the invariant directly, covers every write path, and requires less application protocol. The trade-off is PostgreSQL-specific schema logic in an explicit SQL migration rather than Drizzle's schema API.

## Authentication, authorization, and tenants

Authentication answers “who is this?” Better Auth validates the session in the tRPC context. Authorization answers “may this actor perform this operation?”

Procedure layers are cumulative:

```text
publicProcedure
  → protectedProcedure       (verified session/user)
  → organizationProcedure    (verified membership/tenant)
  → organizationAdminProcedure (OWNER or ADMIN)
```

The Next.js proxy performs only an optimistic cookie-presence redirect for UX. It is not a security boundary. Every server operation validates the session again.

Tenant-owned repository reads and writes include `organization_id`. A client cannot turn a foreign booking ID into a data leak by pairing it with its own organization ID. Booking ownership and elevated cancellation are checked in the service because those rules are specific to that operation. Resource-management services also recheck the role, so callers outside tRPC do not accidentally bypass the rule.

## tRPC and runtime validation

- **Router:** groups cohesive transport operations (`booking`, `resource`, `organization`, `auth`).
- **Procedure:** validates input and invokes one application operation.
- **Middleware:** handles reusable session, membership, role, timing, and error-translation concerns.
- **Context:** exposes only the database, validated session, and three application services.
- **Zod:** protects runtime boundaries; TypeScript alone cannot validate browser/network input.
- **Inference:** UI response types use `inferRouterOutputs<AppRouter>` rather than duplicated DTO interfaces.

`startsAt`, `endsAt`, range bounds, IDs, text limits, and cross-field ordering are validated before service execution. Services repeat essential domain checks because they may later be called from jobs or another transport.

## Dates and timezones

PostgreSQL stores `timestamptz`. The browser's native date/time controls produce a local wall time, which is converted to a JavaScript `Date` (an instant) before SuperJSON transports it. Rendering uses the browser's locale/timezone. Day range endpoints are constructed in local time, which lets the platform account for 23/25-hour DST days instead of assuming every day is exactly 24 hours.

Persisted bookings never use separate date/time strings. Range queries use the same overlap predicate, including across midnight.

## TanStack Query behavior

- Reads have visible loading, empty, and error states.
- Booking creation waits for server/database confirmation. Optimistically pretending it succeeded would be misleading during a race.
- Cancellation updates the exact personal-bookings cache optimistically, cancels in-flight reads, rolls back on error, and reconciles afterward.
- Booking mutations invalidate only booking `list`, `mine`, and `availability` procedure keys. They do not flush unrelated organization/resource/session state.

## Database design and indexes

Domain-owned identifiers are UUIDs. Better Auth owns opaque string identifiers for its user/session/account records; application foreign keys reference those values without assuming their generation format.

Indexes correspond to actual access paths:

- `(organization_id, starts_at, ends_at)` for organization range views
- `(resource_id, starts_at, ends_at)` for calendar filters/conflict-adjacent reads
- `(created_by_user_id, starts_at, ends_at)` for personal history
- membership uniqueness on `(organization_id, user_id)` plus a user lookup index
- active resource lookup by `(organization_id, is_active)`

Resources are deactivated instead of deleted, preserving booking history. Foreign keys use `RESTRICT` where deleting history would be unsafe.

## Local setup

Requirements: Node.js 20.19+, pnpm, and PostgreSQL with permission to install the `btree_gist` extension.

```bash
cp .env.example .env
createdb team_booking
createdb team_booking_test
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

On PowerShell, copy the environment file with `Copy-Item .env.example .env`.

Seed users all use `Password123!`:

| User | Email | Role |
|---|---|---|
| Alice | `alice@acme.test` | OWNER |
| Bob | `bob@acme.test` | ADMIN |
| Charlie | `charlie@acme.test` | MEMBER |

Seed resources are Atlas Meeting Room, Orion Conference Room, Desk A-14, and Projector #1.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

`pnpm test` always runs pure unit tests. PostgreSQL integration tests run when `TEST_DATABASE_URL` is set. CI should always set it; those tests truncate the named database and therefore must point to a disposable test database.

The integration suite covers invalid tenant access, unauthenticated calls, member/admin authorization, all required overlap shapes, allowed adjacent intervals, and two simultaneous competing requests where exactly one succeeds.

## Project map

```text
src/
├── app/                         Next.js pages and API handlers
├── components/                  shared client UI
├── lib/                         tRPC provider, inferred API types, client dates
├── shared/                      transport schemas and pure utilities
└── server/
    ├── auth/                    Better Auth configuration
    ├── db/                      Drizzle schema, migration runner, seed
    ├── domain/                  stable domain errors
    ├── repositories/            tenant-scoped persistence operations
    ├── services/                application orchestration and rules
    └── trpc/                    context, procedures, cohesive routers
drizzle/                         reproducible SQL migrations
```

## Deliberate first-version limits

The availability API returns reservations and simple free gaps inside a requested range. It does not model working hours, recurrence, amenities, locations, or a scheduling engine. Audit logs and invitations are also deferred. Add these when the product needs them; none are required to preserve the booking invariant or tenant boundary.
