import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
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
export const bookingStatus = pgEnum("booking_status", ["PENDING", "CONFIRMED", "CANCELLED", "REJECTED", "NO_SHOW"]);
export const recurrenceFrequency = pgEnum("recurrence_frequency", ["DAILY", "WEEKLY"]);
export const invitationStatus = pgEnum("invitation_status", ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"]);
export const waitlistStatus = pgEnum("waitlist_status", ["WAITING", "NOTIFIED", "FULFILLED", "CANCELLED"]);
export const resourceBlockKind = pgEnum("resource_block_kind", ["MAINTENANCE", "UNAVAILABLE"]);
export const notificationType = pgEnum("notification_type", ["INVITATION", "WAITLIST_OPEN", "BOOKING_APPROVED", "BOOKING_REJECTED"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  timeZone: text("time_zone").notNull().default("UTC"),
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
    requiresApproval: boolean("requires_approval").default(false).notNull(),
    ...timestamps,
  },
  (table) => [
    index("resources_org_active_idx").on(table.organizationId, table.isActive),
    check("resources_capacity_positive", sql`${table.capacity} is null or ${table.capacity} > 0`),
  ],
);

export const bookingSeries = pgTable(
  "booking_series",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    resourceId: uuid("resource_id").notNull().references(() => resources.id, { onDelete: "restrict" }),
    createdByUserId: text("created_by_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    frequency: recurrenceFrequency("frequency").notNull(),
    interval: integer("interval").notNull().default(1),
    occurrenceCount: integer("occurrence_count").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    index("booking_series_org_idx").on(table.organizationId, table.startsAt),
    check("booking_series_duration_positive", sql`${table.durationMinutes} > 0`),
    check("booking_series_interval_positive", sql`${table.interval} > 0`),
    check("booking_series_occurrence_count_positive", sql`${table.occurrenceCount} > 0`),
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
    seriesId: uuid("series_id").references(() => bookingSeries.id, { onDelete: "set null" }),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    noShowAt: timestamp("no_show_at", { withTimezone: true }),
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

export const resourceBlocks = pgTable(
  "resource_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    resourceId: uuid("resource_id").notNull().references(() => resources.id, { onDelete: "restrict" }),
    kind: resourceBlockKind("kind").notNull(),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    index("resource_blocks_resource_range_idx").on(table.resourceId, table.startsAt, table.endsAt),
    check("resource_blocks_valid_interval", sql`${table.startsAt} < ${table.endsAt}`),
  ],
);

export const organizationInvitations = pgTable(
  "organization_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: organizationRole("role").notNull().default("MEMBER"),
    status: invitationStatus("status").notNull().default("PENDING"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdByUserId: text("created_by_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("organization_invitations_email_idx").on(table.email, table.status),
    index("organization_invitations_org_idx").on(table.organizationId, table.status),
  ],
);

export const waitlistEntries = pgTable(
  "waitlist_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    resourceId: uuid("resource_id").notNull().references(() => resources.id, { onDelete: "restrict" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: waitlistStatus("status").notNull().default("WAITING"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("waitlist_resource_range_idx").on(table.resourceId, table.startsAt, table.endsAt, table.status),
    index("waitlist_user_idx").on(table.userId, table.status),
    check("waitlist_entries_valid_interval", sql`${table.startsAt} < ${table.endsAt}`),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
    type: notificationType("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    entityId: text("entity_id"),
    readAt: timestamp("read_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index("notifications_user_unread_idx").on(table.userId, table.readAt, table.createdAt)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("audit_logs_org_created_idx").on(table.organizationId, table.createdAt)],
);

export type OrganizationRole = (typeof organizationRole.enumValues)[number];
export type ResourceType = (typeof resourceType.enumValues)[number];
export type BookingStatus = (typeof bookingStatus.enumValues)[number];
export type RecurrenceFrequency = (typeof recurrenceFrequency.enumValues)[number];
export type InvitationStatus = (typeof invitationStatus.enumValues)[number];
export type WaitlistStatus = (typeof waitlistStatus.enumValues)[number];
export type ResourceBlockKind = (typeof resourceBlockKind.enumValues)[number];
export type NotificationType = (typeof notificationType.enumValues)[number];
