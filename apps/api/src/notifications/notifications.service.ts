import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { NotificationRecord, StoreService } from '../store/store.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly store: StoreService) {}

  notify(input: { entityId: string; personId: string; type: string; title: string; body: string }): NotificationRecord {
    const record: NotificationRecord = {
      id: this.store.nextId('notif'),
      entityId: input.entityId,
      personId: input.personId,
      type: input.type,
      title: input.title,
      body: input.body,
      createdAt: new Date(),
    };
    this.store.notifications.push(record);
    return record;
  }

  private ownPersonId(user: AuthenticatedUser): string | undefined {
    return this.store.persons.find((row) => row.userId === user.id)?.id;
  }

  listForUser(user: AuthenticatedUser): NotificationRecord[] {
    const personId = this.ownPersonId(user);
    if (!personId) return [];
    return this.store.notifications
      .filter((row) => row.personId === personId)
      .reverse()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  markRead(user: AuthenticatedUser, id: string): NotificationRecord {
    const record = this.store.notifications.find((row) => row.id === id);
    if (!record) throw new NotFoundException('Notification not found.');
    const personId = this.ownPersonId(user);
    if (!personId || record.personId !== personId) {
      throw new ForbiddenException('Not allowed to access this notification.');
    }
    record.readAt ??= new Date();
    return record;
  }

  markAllRead(user: AuthenticatedUser): { updated: number } {
    const personId = this.ownPersonId(user);
    if (!personId) return { updated: 0 };
    let updated = 0;
    for (const row of this.store.notifications) {
      if (row.personId === personId && !row.readAt) {
        row.readAt = new Date();
        updated += 1;
      }
    }
    return { updated };
  }
}
