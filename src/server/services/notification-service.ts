import { NotificationRepository } from "@/server/repositories/notification-repository";
import type { NotificationType } from "@/server/db/schema";

export class NotificationService {
  constructor(private readonly notifications: NotificationRepository) {}

  notify(args: { userId: string; organizationId?: string; type: NotificationType; title: string; body: string; entityId?: string }) {
    return this.notifications.create({ ...args, organizationId: args.organizationId ?? null, entityId: args.entityId ?? null });
  }

  async listMine(userId: string) {
    const items = await this.notifications.listForUser(userId);
    return { items, unreadCount: items.filter((item) => !item.readAt).length };
  }

  async markRead(userId: string, notificationId: string) {
    return this.notifications.markRead(userId, notificationId);
  }
}
