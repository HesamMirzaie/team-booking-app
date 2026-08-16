import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BookingConflict } from "@/server/domain/errors";
import type { AuthSession } from "@/server/auth";
import * as schema from "@/server/db/schema";
import { createServices } from "@/server/services";
import { appRouter } from "@/server/trpc/root";

const testUrl = process.env.TEST_DATABASE_URL;
const describeDatabase = testUrl ? describe : describe.skip;

describeDatabase("BookingService with PostgreSQL", () => {
  const client = postgres(testUrl ?? "postgresql://unused", { max: 8 });
  const database = drizzle(client, { schema });
  const service = createServices(database).booking;
  const actor = { id: "test-user", role: "MEMBER" as const };
  let organizationId: string;
  let resourceId: string;

  function sessionFor(id: string, email = `${id}@example.com`): AuthSession {
    const now = new Date();
    return {
      user: { id, name: id, email, emailVerified: true, image: null, createdAt: now, updatedAt: now },
      session: {
        id: `session-${id}`,
        userId: id,
        token: `token-${id}`,
        expiresAt: new Date(now.getTime() + 60_000),
        ipAddress: null,
        userAgent: null,
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  beforeAll(async () => {
    const migrationsPath = path.join(process.cwd(), "drizzle");
    const files = (await readdir(migrationsPath)).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files) {
      await client.unsafe(await readFile(path.join(migrationsPath, file), "utf8"));
    }
  });

  beforeEach(async () => {
    await client`TRUNCATE bookings, resources, organization_members, organizations, accounts, sessions, verifications, users RESTART IDENTITY CASCADE`;
    await database.insert(schema.users).values({ id: actor.id, name: "Test User", email: "test@example.com" });
    const [organization] = await database.insert(schema.organizations).values({ name: "Test", slug: "test" }).returning();
    if (!organization) throw new Error("Test organization was not created");
    organizationId = organization.id;
    await database.insert(schema.organizationMembers).values({ organizationId, userId: actor.id, role: actor.role });
    const [resource] = await database.insert(schema.resources).values({ organizationId, name: "Atlas", type: "MEETING_ROOM" }).returning();
    if (!resource) throw new Error("Test resource was not created");
    resourceId = resource.id;
  });

  afterAll(() => client.end());

  it("enforces all overlap boundaries with half-open semantics", async () => {
    await service.create(organizationId, actor, {
      resourceId, title: "Existing", startsAt: new Date("2027-08-15T10:00:00Z"), endsAt: new Date("2027-08-15T11:00:00Z"),
    });
    const rejected = [
      ["09:30", "10:30"], ["10:30", "11:30"], ["10:15", "10:45"], ["09:00", "12:00"], ["10:00", "11:00"],
    ];
    for (const [start, end] of rejected) {
      await expect(service.create(organizationId, actor, {
        resourceId, title: "Conflict", startsAt: new Date(`2027-08-15T${start}:00Z`), endsAt: new Date(`2027-08-15T${end}:00Z`),
      })).rejects.toBeInstanceOf(BookingConflict);
    }
    await expect(service.create(organizationId, actor, {
      resourceId, title: "Before", startsAt: new Date("2027-08-15T09:00:00Z"), endsAt: new Date("2027-08-15T10:00:00Z"),
    })).resolves.toBeDefined();
    await expect(service.create(organizationId, actor, {
      resourceId, title: "After", startsAt: new Date("2027-08-15T11:00:00Z"), endsAt: new Date("2027-08-15T12:00:00Z"),
    })).resolves.toBeDefined();
  });

  it("allows exactly one of two concurrent competing requests", async () => {
    const request = () => service.create(organizationId, actor, {
      resourceId,
      title: "Concurrent",
      startsAt: new Date("2027-08-16T10:00:00Z"),
      endsAt: new Date("2027-08-16T11:00:00Z"),
    });
    const results = await Promise.allSettled([request(), request()]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const failure = results.find((result) => result.status === "rejected");
    expect(failure).toMatchObject({ status: "rejected", reason: expect.any(BookingConflict) });
  });

  it("rejects unauthenticated and cross-tenant procedure calls", async () => {
    const services = createServices(database);
    const anonymous = appRouter.createCaller({ db: database, services, session: null });
    await expect(anonymous.auth.me()).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    await database.insert(schema.users).values({ id: "outsider", name: "Outsider", email: "outsider@example.com" });
    const outsider = appRouter.createCaller({ db: database, services, session: sessionFor("outsider") });
    await expect(outsider.resource.list({ organizationId })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows admins but not members to manage resources", async () => {
    const services = createServices(database);
    const member = appRouter.createCaller({ db: database, services, session: sessionFor(actor.id, "test@example.com") });
    const input = { organizationId, name: "New room", type: "MEETING_ROOM" as const };
    await expect(member.resource.create(input)).rejects.toMatchObject({ code: "FORBIDDEN" });

    await database.update(schema.organizationMembers).set({ role: "ADMIN" });
    const admin = appRouter.createCaller({ db: database, services, session: sessionFor(actor.id, "test@example.com") });
    await expect(admin.resource.create(input)).resolves.toMatchObject({ name: "New room" });
  });

  it("lets a new user create and isolate multiple organizations", async () => {
    await client`TRUNCATE bookings, resources, organization_members, organizations, accounts, sessions, verifications, users RESTART IDENTITY CASCADE`;
    await database.insert(schema.users).values({ id: actor.id, name: "Test User", email: "test@example.com" });

    const services = createServices(database);
    const caller = appRouter.createCaller({ db: database, services, session: sessionFor(actor.id, "test@example.com") });
    const first = await caller.organization.create({ name: "Acme Engineering" });
    const second = await caller.organization.create({ name: "Acme Engineering" });

    expect(first.slug).not.toBe(second.slug);
    expect(first.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(first.slug.length).toBeLessThanOrEqual(80);
    await expect(caller.organization.listMine()).resolves.toMatchObject([
      { organization: { id: first.id }, role: "OWNER" },
      { organization: { id: second.id }, role: "OWNER" },
    ]);

    await database.insert(schema.users).values({ id: "outsider", name: "Outsider", email: "outsider@example.com" });
    const outsider = appRouter.createCaller({ db: database, services, session: sessionFor("outsider") });
    await expect(outsider.organization.getById({ organizationId: first.id })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
