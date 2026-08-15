import { and, eq, gt, lt } from "drizzle-orm";
import type { Database } from "@/server/db";
import { resourceBlocks, resources, type ResourceType } from "@/server/db/schema";

type ResourceValues = {
  name: string;
  description?: string | null;
  type: ResourceType;
  capacity?: number | null;
  requiresApproval?: boolean;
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

  async findBlockingInterval(resourceId: string, startsAt: Date, endsAt: Date) {
    const [block] = await this.db.select().from(resourceBlocks).where(and(
      eq(resourceBlocks.resourceId, resourceId),
      lt(resourceBlocks.startsAt, endsAt),
      gt(resourceBlocks.endsAt, startsAt),
    )).limit(1);
    return block;
  }

  listBlocks(organizationId: string, resourceId: string, from: Date, to: Date) {
    return this.db.select().from(resourceBlocks).where(and(
      eq(resourceBlocks.organizationId, organizationId),
      eq(resourceBlocks.resourceId, resourceId),
      lt(resourceBlocks.startsAt, to),
      gt(resourceBlocks.endsAt, from),
    )).orderBy(resourceBlocks.startsAt);
  }

  async createBlock(values: typeof resourceBlocks.$inferInsert) {
    const [block] = await this.db.insert(resourceBlocks).values(values).returning();
    return block;
  }

  async deleteBlock(organizationId: string, resourceId: string, blockId: string) {
    const [block] = await this.db.delete(resourceBlocks).where(and(
      eq(resourceBlocks.id, blockId),
      eq(resourceBlocks.organizationId, organizationId),
      eq(resourceBlocks.resourceId, resourceId),
    )).returning();
    return block;
  }
}
