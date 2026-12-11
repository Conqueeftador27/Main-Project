import { Injectable } from '@nestjs/common';
import { StoreService } from '../store/store.service';
import { getRequestContext } from '../common/request-context';

@Injectable()
export class AuditService {
  constructor(private readonly store: StoreService) {}

  record(input: {
    actorUserId?: string;
    actorLabel: string;
    entityId?: string;
    action: string;
    recordType: string;
    recordId?: string;
    metadata?: Record<string, unknown>;
  }): void {
    const request = getRequestContext();
    this.store.auditLogs.unshift({
      id: this.store.nextId('audit'),
      actorUserId: input.actorUserId,
      actorLabel: input.actorLabel,
      entityId: input.entityId,
      action: input.action,
      recordType: input.recordType,
      recordId: input.recordId,
      metadata: input.metadata,
      ipAddress: request?.ipAddress,
      userAgent: request?.userAgent,
      requestId: request?.requestId,
      createdAt: new Date(),
    });
  }

  listForEntities(entityIds: string[] | null, limit = 100) {
    const rows = entityIds
      ? this.store.auditLogs.filter((row) => !row.entityId || entityIds.includes(row.entityId))
      : this.store.auditLogs;
    return rows.slice(0, Math.min(Math.max(limit, 1), 500));
  }

  listForUser(entityIds: string[] | null, userId: string, limit = 100) {
    const rows = this.listForEntities(entityIds, 500).filter(
      (row) => row.actorUserId === userId || (row.recordType === 'user' && row.recordId === userId),
    );
    return rows.slice(0, Math.min(Math.max(limit, 1), 500));
  }
}
