import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { IdentityService } from '../identity/identity.service';
import { ComplaintRecord, StoreService } from '../store/store.service';
import { CreateComplaintDto, ResolveComplaintDto, SuspendChargesDto } from './dto';

function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return d;
}

function addCalendarDays(from: Date, days: number): Date {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d;
}

@Injectable()
export class ComplaintsService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
  ) {}

  private assertScope(user: AuthenticatedUser, entityId: string): void {
    this.identity.assertEntityAccess(user, entityId);
  }

  private ownPersonId(user: AuthenticatedUser): string | undefined {
    return this.store.persons.find((row) => row.userId === user.id)?.id;
  }

  create(user: AuthenticatedUser, dto: CreateComplaintDto): ComplaintRecord {
    this.assertScope(user, dto.entityId);
    const person = this.store.persons.find((row) => row.userId === user.id);
    const now = new Date();
    const record: ComplaintRecord = {
      id: this.store.nextId('cmp'),
      entityId: dto.entityId,
      personId: person?.id,
      category: dto.category,
      message: dto.message,
      status: 'received',
      suspendedCharges: false,
      receivedAt: now,
      ackDueAt: addBusinessDays(now, 2),
      resolveDueAt: addCalendarDays(now, 30),
    };
    this.store.complaints.push(record);
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: dto.entityId, action: 'complaint.created', recordType: 'complaint', recordId: record.id, metadata: { category: dto.category } });
    return record;
  }

  list(user: AuthenticatedUser): ComplaintRecord[] {
    const staff = user.permissions.includes('complaints:edit');
    const personId = this.ownPersonId(user);
    return this.store.complaints.filter((row) =>
      staff ? user.entityIds.includes(row.entityId) : personId !== undefined && row.personId === personId,
    );
  }

  private getOrThrow(id: string): ComplaintRecord {
    const record = this.store.complaints.find((row) => row.id === id);
    if (!record) throw new NotFoundException('Complaint not found.');
    return record;
  }

  private assertStaff(actor: AuthenticatedUser, record: ComplaintRecord): void {
    if (!actor.entityIds.includes(record.entityId)) throw new ForbiddenException('User is not assigned to this entity.');
  }

  acknowledge(actor: AuthenticatedUser, id: string): ComplaintRecord {
    const record = this.getOrThrow(id);
    this.assertStaff(actor, record);
    if (record.status !== 'received') throw new ConflictException('Complaint has already been acknowledged or closed.');
    record.status = 'acknowledged';
    record.acknowledgedAt = new Date();
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: record.entityId, action: 'complaint.acknowledged', recordType: 'complaint', recordId: record.id });
    return record;
  }

  setSuspended(actor: AuthenticatedUser, id: string, dto: SuspendChargesDto): ComplaintRecord {
    const record = this.getOrThrow(id);
    this.assertStaff(actor, record);
    if (record.status === 'resolved') throw new ConflictException('Complaint is already resolved.');
    record.suspendedCharges = dto.suspended;
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: record.entityId, action: dto.suspended ? 'complaint.charges_suspended' : 'complaint.charges_resumed', recordType: 'complaint', recordId: record.id });
    return record;
  }

  escalate(actor: AuthenticatedUser, id: string): ComplaintRecord {
    const record = this.getOrThrow(id);
    this.assertStaff(actor, record);
    if (record.status === 'resolved') throw new ConflictException('Complaint is already resolved.');
    record.status = 'escalated';
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: record.entityId, action: 'complaint.escalated', recordType: 'complaint', recordId: record.id });
    return record;
  }

  resolve(actor: AuthenticatedUser, id: string, dto: ResolveComplaintDto): ComplaintRecord {
    const record = this.getOrThrow(id);
    this.assertStaff(actor, record);
    if (record.status === 'resolved') throw new ConflictException('Complaint is already resolved.');
    record.status = 'resolved';
    record.resolvedAt = new Date();
    record.resolutionNote = dto.resolutionNote;
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: record.entityId, action: 'complaint.resolved', recordType: 'complaint', recordId: record.id, metadata: { category: record.category } });
    return record;
  }

  stats(user: AuthenticatedUser) {
    const rows = this.store.complaints.filter((row) => user.entityIds.includes(row.entityId));
    const byCategory = new Map<string, { received: number; resolved: number }>();
    for (const row of rows) {
      const entry = byCategory.get(row.category) ?? { received: 0, resolved: 0 };
      entry.received += 1;
      if (row.status === 'resolved') entry.resolved += 1;
      byCategory.set(row.category, entry);
    }
    const resolved = rows.filter((row) => row.resolvedAt);
    const avgDays = resolved.length
      ? Math.round((resolved.reduce((sum, row) => sum + (row.resolvedAt!.getTime() - row.receivedAt.getTime()), 0) / resolved.length / 86_400_000) * 10) / 10
      : null;
    const now = new Date();
    return {
      generatedAt: now,
      sample: true,
      totalReceived: rows.length,
      byCategory: [...byCategory.entries()].map(([category, v]) => ({ category, received: v.received, resolved: v.resolved })),
      overdueAcknowledgement: rows.filter((row) => !row.acknowledgedAt && row.ackDueAt < now).length,
      overdueResolution: rows.filter((row) => row.status !== 'resolved' && row.resolveDueAt < now).length,
      averageResolutionDays: avgDays,
    };
  }
}
