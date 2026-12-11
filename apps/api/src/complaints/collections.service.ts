import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import Decimal from 'decimal.js';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { CollectionActivityRecord, CollectionCaseRecord, LoanAccountRecord, StoreService } from '../store/store.service';
import { CreateCollectionCaseDto, LogCollectionActivityDto } from './dto';

Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP });

export function paidPerRow(store: StoreService, loan: LoanAccountRecord): Decimal[] {
  const paid = loan.schedule.map(() => new Decimal(0));
  for (const payment of store.payments) {
    if (payment.loanAccountId !== loan.id || payment.status !== 'successful') continue;
    for (const alloc of payment.allocations) {
      const idx = alloc.scheduleIndex - 1;
      if (paid[idx]) paid[idx] = paid[idx].plus(alloc.principalPeso).plus(alloc.interestPeso).plus(alloc.feePeso);
    }
  }
  return paid;
}

export function bucketForDueDate(dueDateIso: string, today = new Date()): string {
  const due = new Date(`${dueDateIso}T00:00:00`);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.floor((startOfToday.getTime() - due.getTime()) / 86_400_000);
  if (days <= 0) return 'current';
  if (days <= 30) return '1-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '90+';
}

@Injectable()
export class CollectionsService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
  ) {}

  private assertScope(user: AuthenticatedUser, entityId: string): void {
    if (!user.entityIds.includes(entityId)) throw new ConflictException('User is not assigned to this entity.');
  }

  createCase(actor: AuthenticatedUser, dto: CreateCollectionCaseDto): CollectionCaseRecord {
    const loan = this.store.loanAccounts.find((row) => row.id === dto.loanAccountId);
    if (!loan) throw new NotFoundException('Loan not found.');
    this.assertScope(actor, loan.entityId);
    if (this.store.collectionCases.some((row) => row.loanAccountId === loan.id && row.status === 'open')) {
      throw new ConflictException('An open collection case already exists for this loan.');
    }
    const paid = paidPerRow(this.store, loan);
    let bucket = 'current';
    loan.schedule.forEach((row, idx) => {
      const remaining = new Decimal(row.totalDue).minus(paid[idx]);
      if (remaining.greaterThan(0)) {
        const b = bucketForDueDate(row.dueDate);
        if (b !== 'current') bucket = b;
      }
    });
    const record: CollectionCaseRecord = {
      id: this.store.nextId('case'),
      entityId: loan.entityId,
      loanAccountId: loan.id,
      bucket,
      status: 'open',
      createdAt: new Date(),
    };
    this.store.collectionCases.push(record);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: loan.entityId, action: 'collections.case_created', recordType: 'collection_case', recordId: record.id, metadata: { bucket } });
    return record;
  }

  listCases(user: AuthenticatedUser): CollectionCaseRecord[] {
    return this.store.collectionCases.filter((row) => user.entityIds.includes(row.entityId));
  }

  logActivity(actor: AuthenticatedUser, caseId: string, dto: LogCollectionActivityDto): CollectionActivityRecord {
    const kase = this.store.collectionCases.find((row) => row.id === caseId);
    if (!kase) throw new NotFoundException('Collection case not found.');
    this.assertScope(actor, kase.entityId);
    if (kase.status !== 'open') throw new ConflictException('Collection case is closed.');
    // By design there is no contact/target field: activities address the borrower only,
    // using approved templates (REG-06). The DTO enum is the allowlist.
    const activity: CollectionActivityRecord = {
      id: this.store.nextId('act'),
      caseId: kase.id,
      entityId: kase.entityId,
      channel: dto.channel,
      templateCode: dto.templateCode,
      outcome: dto.outcome,
      actorUserId: actor.id,
      createdAt: new Date(),
    };
    this.store.collectionActivities.push(activity);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: kase.entityId, action: 'collections.activity_logged', recordType: 'collection_activity', recordId: activity.id, metadata: { channel: dto.channel, templateCode: dto.templateCode } });
    return activity;
  }

  listActivities(user: AuthenticatedUser, caseId: string): CollectionActivityRecord[] {
    const kase = this.store.collectionCases.find((row) => row.id === caseId);
    if (!kase) throw new NotFoundException('Collection case not found.');
    this.assertScope(user, kase.entityId);
    return this.store.collectionActivities.filter((row) => row.caseId === caseId);
  }
}
