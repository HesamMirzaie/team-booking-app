# Team Booking System

A deliberately small internal booking application for learning production-oriented tRPC, TanStack Query, PostgreSQL, Drizzle, Zod, Better Auth, authorization, concurrency control, and shadcn/ui.

## What works

- Email/username/password sign-in and self-service account creation with Better Auth
- Organization membership and `OWNER`, `ADMIN`, and `MEMBER` roles
- Tenant-safe resource listing and admin resource management
- Filtered organization, availability, and personal booking queries
- Booking creation, editing, and cancellation
- Organization switching, invitations, and owner-controlled role changes
- Recurring booking series, approval-required resources, check-in/no-show release, and resource availability blocks
- Waitlists with in-app vacancy notifications, approval notifications, audit logs, and resource-utilization analytics
- Responsive shadcn/ui dashboard, sidebar, day calendar, forms, dialogs, and resource manager
- PostgreSQL-enforced protection from concurrent overlapping reservations
- Runtime validation, domain errors, tRPC translation, targeted cache invalidation, and optimistic cancellation
- Unit, authorization, overlap, and PostgreSQL concurrency tests

## Architecture

```text
+-------------------------+
| React + shadcn/ui       |
+------------+------------+
             |
             v
+-------------------------+
| tRPC + TanStack Query   |
+------------+------------+
             |
             v
+-------------------------+
| tRPC routers            |
| validation / auth       |
+------------+------------+
             |
             v
+-------------------------+
| application services    |
| booking/resource rules  |
+------------+------------+
             |
             v
+-------------------------+
| repositories / Drizzle  |
+------------+------------+
             |
             v
+-------------------------+
| PostgreSQL              |
| constraints / locking   |
+-------------------------+
```

Dependency direction is intentional:

```text
React -> tRPC -> services -> repositories / Drizzle -> PostgreSQL
```

- Routers validate transport input, establish identity and tenant context, and call a service.
- Services orchestrate permissions and domain rules without knowing about React or tRPC.
- Repositories contain tenant-scoped persistence queries, not business decisions.
- Domain errors are translated centrally to stable tRPC error codes. Raw database errors never reach the browser.
- `src/components/ui` contains registry-managed shadcn primitives. App-level components compose them without duplicating their styling or behavior.

There are no generic base repositories, factories, or CRUD router generators. Explicit domain code keeps meaningful booking behavior visible.

## Booking invariant and concurrency

Two intervals overlap when:

```text
existing.starts_at < requested.ends_at
AND
existing.ends_at > requested.starts_at
```

Intervals are half-open: `[start, end)`. Therefore `10:00-11:00` and `11:00-12:00` are adjacent, not overlapping.

The service performs a conflict query first so an ordinary conflict gets a useful domain error. That query alone cannot guarantee correctness:

```text
request A: check -> free --+
request B: check -> free --+-- both could insert
```

PostgreSQL is the final authority. The migration enables `btree_gist` and creates this partial exclusion constraint:

```sql
EXCLUDE USING gist (
  resource_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status = 'CONFIRMED');
```

Competing inserts or updates cannot both commit. PostgreSQL reports exclusion violation `23P01`; the service converts it to `BookingConflict`, which tRPC exposes as `CONFLICT`. Cancelling removes the row from the partial constraint and makes the interval available again.

Alternatives include advisory locks, serializable transactions with retries, or locking one resource row per attempt. The exclusion constraint states the invariant directly and protects every write path. Its trade-off is PostgreSQL-specific SQL that Drizzle cannot express cleanly in the schema API.

## Authentication, authorization, and tenants

Authentication answers "who is this?" Better Auth validates the session in the tRPC context. Authorization answers "may this actor perform this operation?"

```text
publicProcedure
  -> protectedProcedure          verified session and user
  -> organizationProcedure       verified membership and tenant
  -> organizationAdminProcedure  OWNER or ADMIN
```

The Next.js proxy performs only an optimistic cookie-presence redirect for UX. Every server operation independently validates the session. Tenant-owned repository operations include `organization_id`, preventing horizontal privilege escalation with a foreign booking or resource ID.

## tRPC and runtime validation

- Routers group cohesive operations: `booking`, `resource`, `organization`, and `auth`.
- Procedures validate input and invoke one application operation.
- Middleware handles reusable session, membership, role, timing, and error translation concerns.
- Context exposes only the database, validated session, and application services.
- Zod protects runtime boundaries; TypeScript cannot validate browser or network input.
- UI response types use `inferRouterOutputs<AppRouter>` instead of duplicated DTO interfaces.

`startsAt`, `endsAt`, range bounds, IDs, text limits, and cross-field ordering are validated before service execution. Services repeat essential rules because jobs or another transport may call them later.

## Dates and timezones

PostgreSQL stores `timestamptz`. Native date/time controls produce a local wall time, converted to a JavaScript `Date` before SuperJSON transports it. Rendering uses the browser locale and timezone. Local day boundaries naturally account for 23-hour and 25-hour DST days.

Bookings persist instants, never separate date and time strings. Range queries use the same overlap predicate, including across midnight.

## UI and TanStack Query behavior

- shadcn semantic tokens define light and dark-ready colors; pages do not use ad-hoc status colors.
- The responsive `Sidebar` supplies desktop, mobile sheet, and keyboard-toggle behavior.
- Forms compose `Field`, `FieldLabel`, input primitives, and accessible error states.
- Loading, error, and empty states use shared components built from `Skeleton`, `Alert`, and `Empty`.
- Edit and destructive actions use `Dialog` and `AlertDialog` instead of browser prompts.
- Booking creation waits for database confirmation because a concurrent request may win.
- Cancellation updates the exact personal-bookings cache optimistically, rolls back on error, and reconciles afterward.
- Booking mutations invalidate only booking `list`, `mine`, and `availability` procedure keys.

## Database indexes

Indexes correspond to actual access paths:

- `(organization_id, starts_at, ends_at)` for organization range views
- `(resource_id, starts_at, ends_at)` for resource calendar and conflict-adjacent reads
- `(created_by_user_id, starts_at, ends_at)` for personal history
- membership uniqueness on `(organization_id, user_id)` plus a user lookup index
- active resource lookup by `(organization_id, is_active)`

Resources are deactivated instead of deleted, preserving booking history.

## Local setup

Requirements: Node.js 20.19+, pnpm, and PostgreSQL with permission to install `btree_gist`.

```bash
cp .env.example .env
createdb team_booking
createdb team_booking_test
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

On PowerShell, copy the environment file with `Copy-Item .env.example .env` and create databases using pgAdmin or `createdb.exe`.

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

`vitest.config.ts` loads `.env`; PostgreSQL integration tests therefore run whenever `TEST_DATABASE_URL` is present. They truncate that database, so it must always point to a disposable test database. The integration suite covers tenant access, unauthenticated calls, member/admin authorization, required overlap shapes, allowed adjacent intervals, and two competing requests where exactly one succeeds.

## Project map

```text
src/
|-- app/                 Next.js pages and API handlers
|-- components/
|   |-- ui/              registry-managed shadcn primitives
|   `-- *.tsx            shared app-level compositions
|-- hooks/               browser and responsive hooks
|-- lib/                 tRPC provider, inferred types, client dates
|-- shared/              transport schemas and pure utilities
`-- server/
    |-- auth/            Better Auth configuration
    |-- db/              Drizzle schema, migration runner, seed
    |-- domain/          stable domain errors
    |-- repositories/    tenant-scoped persistence
    |-- services/        application orchestration and rules
    `-- trpc/            context, procedures, cohesive routers
drizzle/                 reproducible SQL migrations
```

## Deliberate first-version limits

Availability returns reservations, availability blocks, and simple free gaps inside a requested range. Recurrence supports daily or weekly finite series (2–52 occurrences). It intentionally does not yet model complex working hours, amenities, locations, external email delivery, or a full scheduling engine.
