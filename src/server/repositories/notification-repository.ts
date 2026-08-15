import { and, desc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/server/db";
import { notifications } from "@/server/db/schema";

export class NotificationRepository {
  constructor(private readonly db: Database) {}

  create(values: typeof notifications.$inferInsert) {
    return this.db.insert(notifications).values(values);
  }

  listForUser(userId: string) {
    return this.db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(100);
  }

  unreadCount(userId: string) {
    return this.db.select().from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  }

  async markRead(userId: string, notificationId: string) {
    const [notification] = await this.db.update(notifications).set({ readAt: new Date(), updatedAt: new Date() }).where(and(
      eq(notifications.id, notificationId),
      eq(notifications.userId, userId),
    )).returning();
    return notification;
  }
}
