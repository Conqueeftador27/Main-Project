import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { ApprovalLimitRecord, StoreService } from '../store/store.service';
import { EntitiesService } from './entities.service';

function toCentavos(amount: number): number {
  return Math.round(amount * 100);
}

function parsePeso(value: string): number {
  return Math.round(Number.parseFloat(value) * 100);
}

@Injectable()
export class ApprovalLimitsService {
  constructor(
    private readonly store: StoreService,
    private readonly entities: EntitiesService,
  ) {}

  private applicableLimits(user: AuthenticatedUser, entityId: string): ApprovalLimitRecord[] {
    this.entities.assertEntityAccess(user, entityId);
    this.entities.getOrganization(user, entityId);
    return this.store.approvalLimits.filter(
      (row) => row.entityId === entityId && user.roles.includes(row.roleCode),
    );
  }

  listForUser(user: AuthenticatedUser, entityId: string): ApprovalLimitRecord[] {
    return this.applicableLimits(user, entityId);
  }

  check(user: AuthenticatedUser, entityId: string, amountPeso: number) {
    const limits = this.applicableLimits(user, entityId);
    const amountCentavos = toCentavos(amountPeso);
    if (!limits.length) {
      return {
        entityId,
        amountPeso,
        allowed: false,
        limitPeso: null,
        requiresCoApproval: false,
        reason: 'No approval limit is configured for your role in this entity.',
      };
    }
    const best = limits.reduce((max, row) =>
      parsePeso(row.maxAmountPeso) > parsePeso(max.maxAmountPeso) ? row : max,
    );
    const limitCentavos = parsePeso(best.maxAmountPeso);
    const allowed = amountCentavos <= limitCentavos;
    const threshold = best.coApprovalThresholdPeso ? parsePeso(best.coApprovalThresholdPeso) : null;
    return {
      entityId,
      amountPeso,
      allowed,
      limitPeso: limitCentavos / 100,
      requiresCoApproval: allowed && threshold !== null && amountCentavos >= threshold,
      reason: !allowed
        ? 'Amount exceeds your approval limit.'
        : threshold !== null && amountCentavos >= threshold
          ? 'Within your limit, but co-approval is required at or above your threshold.'
          : 'Within your approval limit.',
    };
  }
}
