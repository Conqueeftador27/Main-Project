import { Injectable } from '@nestjs/common';
import Decimal from 'decimal.js';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { StoreService } from '../store/store.service';
import { ComplaintsService } from './complaints.service';
import { bucketForDueDate, paidPerRow } from './collections.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly store: StoreService,
    private readonly complaints: ComplaintsService,
  ) {}

  complaintStatistics(user: AuthenticatedUser) {
    return this.complaints.stats(user);
  }

  aging(user: AuthenticatedUser) {
    const buckets: Record<string, Decimal> = {
      current: new Decimal(0),
      '1-30': new Decimal(0),
      '31-60': new Decimal(0),
      '61-90': new Decimal(0),
      '90+': new Decimal(0),
    };
    for (const loan of this.store.loanAccounts) {
      if (!user.entityIds.includes(loan.entityId) || loan.status !== 'active') continue;
      const paid = paidPerRow(this.store, loan);
      loan.schedule.forEach((row, idx) => {
        const remaining = new Decimal(row.totalDue).minus(paid[idx]);
        if (remaining.greaterThan(0)) {
          const bucket = bucketForDueDate(row.dueDate);
          buckets[bucket] = buckets[bucket].plus(remaining);
        }
      });
    }
    return {
      generatedAt: new Date(),
      sample: true,
      currency: 'PHP',
      rows: Object.entries(buckets).map(([bucket, amount]) => ({
        bucket,
        amountPeso: amount.toDecimalPlaces(2).toFixed(2),
      })),
    };
  }
}
