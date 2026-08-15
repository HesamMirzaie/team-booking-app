import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

export const organizationRole = pgEnum("organization_role", ["OWNER", "ADMIN", "MEMBER"]);
export const resourceType = pgEnum("resource_type", ["MEETING_ROOM", "DESK", "EQUIPMENT"]);
export const bookingStatus = pgEnum("booking_status", ["CONFIRMED", "CANCELLED"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  ...timestamps,
});

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: organizationRole("role").default("MEMBER").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("organization_members_org_user_uidx").on(table.organizationId, table.userId),
    index("organization_members_user_idx").on(table.userId),
  ],
);

export const resources = pgTable(
  "resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description"),
    type: resourceType("type").notNull(),
    capacity: integer("capacity"),
    isActive: boolean("is_active").default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    index("resources_org_active_idx").on(table.organizationId, table.isActive),
    check("resources_capacity_positive", sql`${table.capacity} is null or ${table.capacity} > 0`),
  ],
);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "restrict" }),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: bookingStatus("status").default("CONFIRMED").notNull(),
    ...timestamps,
  },
  (table) => [
    check("bookings_valid_interval", sql`${table.startsAt} < ${table.endsAt}`),
    // These indexes match the three read paths; ends_at completes the overlap filter.
    index("bookings_org_range_idx").on(table.organizationId, table.startsAt, table.endsAt),
    index("bookings_resource_range_idx").on(table.resourceId, table.startsAt, table.endsAt),
    index("bookings_user_range_idx").on(table.createdByUserId, table.startsAt, table.endsAt),
  ],
);

export type OrganizationRole = (typeof organizationRole.enumValues)[number];
export type ResourceType = (typeof resourceType.enumValues)[number];
export type BookingStatus = (typeof bookingStatus.enumValues)[number];
