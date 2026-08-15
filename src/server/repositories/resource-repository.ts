import { and, eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { resources, type ResourceType } from "@/server/db/schema";

type ResourceValues = {
  name: string;
  description?: string | null;
  type: ResourceType;
  capacity?: number | null;
};

export class ResourceRepository {
  constructor(private readonly db: Database) {}

  list(organizationId: string, includeInactive = false) {
    return this.db.select().from(resources).where(
      includeInactive
        ? eq(resources.organizationId, organizationId)
        : and(eq(resources.organizationId, organizationId), eq(resources.isActive, true)),
    ).orderBy(resources.name);
  }

  async findById(organizationId: string, resourceId: string) {
    const [resource] = await this.db.select().from(resources).where(
      and(eq(resources.organizationId, organizationId), eq(resources.id, resourceId)),
    ).limit(1);
    return resource;
  }

  async create(organizationId: string, values: ResourceValues) {
    const [resource] = await this.db.insert(resources).values({ organizationId, ...values }).returning();
    return resource;
  }

  async update(organizationId: string, resourceId: string, values: Partial<ResourceValues>) {
    const [resource] = await this.db.update(resources).set({ ...values, updatedAt: new Date() }).where(
      and(eq(resources.organizationId, organizationId), eq(resources.id, resourceId)),
    ).returning();
    return resource;
  }

  async archive(organizationId: string, resourceId: string) {
    const [resource] = await this.db.update(resources).set({ isActive: false, updatedAt: new Date() }).where(
      and(eq(resources.organizationId, organizationId), eq(resources.id, resourceId)),
    ).returning();
    return resource;
  }

  async activate(organizationId: string, resourceId: string) {
    const [resource] = await this.db.update(resources).set({ isActive: true, updatedAt: new Date() }).where(
      and(eq(resources.organizationId, organizationId), eq(resources.id, resourceId)),
    ).returning();
    return resource;
  }
}
