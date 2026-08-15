import { and, eq } from "drizzle-orm";
import { auth } from "@/server/auth";
import { db, sqlClient } from "@/server/db";
import { bookings, organizationMembers, organizations, resources, users, type OrganizationRole, type ResourceType } from "@/server/db/schema";

const seedUsers = [
  { name: "Alice", username: "alice", email: "alice@acme.test", role: "OWNER" as OrganizationRole },
  { name: "Bob", username: "bob", email: "bob@acme.test", role: "ADMIN" as OrganizationRole },
  { name: "Charlie", username: "charlie", email: "charlie@acme.test", role: "MEMBER" as OrganizationRole },
];
const seedResources = [
  { name: "Atlas Meeting Room", type: "MEETING_ROOM" as ResourceType, capacity: 8 },
  { name: "Orion Conference Room", type: "MEETING_ROOM" as ResourceType, capacity: 16 },
  { name: "Desk A-14", type: "DESK" as ResourceType, capacity: 1 },
  { name: "Projector #1", type: "EQUIPMENT" as ResourceType, capacity: null },
];

try {
  const members: { id: string; role: OrganizationRole }[] = [];
  for (const person of seedUsers) {
    const [existing] = await db.select().from(users).where(eq(users.email, person.email)).limit(1);
    if (!existing) {
      await auth.api.signUpEmail({ body: { name: person.name, username: person.username, email: person.email, password: "Password123!" } });
    }
    const [user] = await db.select().from(users).where(eq(users.email, person.email)).limit(1);
    if (!user) throw new Error(`Could not seed ${person.email}`);
    if (user.username !== person.username) await db.update(users).set({ username: person.username, displayUsername: person.username, updatedAt: new Date() }).where(eq(users.id, user.id));
    members.push({ id: user.id, role: person.role });
  }

  const [existingOrganization] = await db.select().from(organizations).where(eq(organizations.slug, "acme-engineering")).limit(1);
  const [createdOrganization] = existingOrganization ? [] : await db.insert(organizations).values({ name: "Acme Engineering", slug: "acme-engineering" }).returning();
  const organization = existingOrganization ?? createdOrganization;
  if (!organization) throw new Error("Could not seed organization");

  for (const member of members) {
    await db.insert(organizationMembers).values({ organizationId: organization.id, userId: member.id, role: member.role }).onConflictDoUpdate({
      target: [organizationMembers.organizationId, organizationMembers.userId],
      set: { role: member.role, updatedAt: new Date() },
    });
  }

  const createdResources: (typeof resources.$inferSelect)[] = [];
  for (const input of seedResources) {
    const [existing] = await db.select().from(resources).where(and(eq(resources.organizationId, organization.id), eq(resources.name, input.name))).limit(1);
    const [created] = existing ? [] : await db.insert(resources).values({ organizationId: organization.id, ...input }).returning();
    const resource = existing ?? created;
    if (resource) createdResources.push(resource);
  }

  const alice = members[0];
  const atlas = createdResources[0];
  if (alice && atlas) {
    const startsAt = new Date(); startsAt.setDate(startsAt.getDate() + 1); startsAt.setHours(10, 0, 0, 0);
    const endsAt = new Date(startsAt); endsAt.setHours(11);
    const [existing] = await db.select().from(bookings).where(and(eq(bookings.resourceId, atlas.id), eq(bookings.title, "Architecture sync"))).limit(1);
    if (!existing) await db.insert(bookings).values({ organizationId: organization.id, resourceId: atlas.id, createdByUserId: alice.id, title: "Architecture sync", startsAt, endsAt });
  }
  console.info("Seeded Acme Engineering. Password for all users: Password123!");
} finally {
  await sqlClient.end();
}
