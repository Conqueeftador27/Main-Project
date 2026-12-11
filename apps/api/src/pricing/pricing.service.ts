import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import Decimal from 'decimal.js';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { IdentityService } from '../identity/identity.service';
import { DisclosureRecord, ProductRecord, ProductTermsVersionRecord, ScheduleRowRecord, StoreService } from '../store/store.service';
import { CreateDisclosureDto, CreateProductDto, CreateTermsVersionDto, QuoteDto } from './dto';

Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP });

function money(value: Decimal): string {
  return value.toDecimalPlaces(2).toFixed(2);
}

function round2(value: Decimal): Decimal {
  return value.toDecimalPlaces(2);
}

@Injectable()
export class PricingService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
  ) {}

  private assertScope(user: AuthenticatedUser, entityId: string): void {
    if (!user.entityIds.includes(entityId)) {
      throw new ForbiddenException('User is not assigned to this entity.');
    }
  }

  private getProductOrThrow(productId: string): ProductRecord {
    const product = this.store.products.find((row) => row.id === productId);
    if (!product) throw new NotFoundException('Product not found.');
    return product;
  }

  private activeTerms(productId: string): ProductTermsVersionRecord {
    const terms = [...this.store.productTermsVersions]
      .reverse()
      .find((row) => row.productId === productId && row.status === 'active');
    if (!terms) throw new NotFoundException('No active terms version for this product.');
    return terms;
  }

  listProducts(user: AuthenticatedUser, entityId?: string): ProductRecord[] {
    return this.store.products.filter(
      (row) => user.entityIds.includes(row.entityId) && (!entityId || row.entityId === entityId),
    );
  }

  listVersions(user: AuthenticatedUser, productId: string): ProductTermsVersionRecord[] {
    const product = this.getProductOrThrow(productId);
    this.assertScope(user, product.entityId);
    return this.store.productTermsVersions.filter((row) => row.productId === productId);
  }

  createProduct(actor: AuthenticatedUser, dto: CreateProductDto): ProductRecord {
    this.assertScope(actor, dto.entityId);
    if (this.store.products.some((row) => row.entityId === dto.entityId && row.code === dto.code)) {
      throw new ConflictException('A product with this code already exists for this entity.');
    }
    const product: ProductRecord = {
      id: this.store.nextId('prod'),
      entityId: dto.entityId,
      code: dto.code,
      name: dto.name,
      kind: dto.kind,
      status: 'active',
      createdAt: new Date(),
    };
    this.store.products.push(product);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: dto.entityId, action: 'pricing.product_created', recordType: 'product', recordId: product.id, metadata: { code: dto.code, kind: dto.kind } });
    return product;
  }

  createTermsVersion(actor: AuthenticatedUser, productId: string, dto: CreateTermsVersionDto): ProductTermsVersionRecord {
    const product = this.getProductOrThrow(productId);
    this.assertScope(actor, product.entityId);
    if (new Decimal(dto.minAmountPeso).greaterThan(dto.maxAmountPeso)) {
      throw new BadRequestException('minAmountPeso must not exceed maxAmountPeso.');
    }
    const version: ProductTermsVersionRecord = {
      id: this.store.nextId('ver'),
      productId,
      entityId: product.entityId,
      versionLabel: dto.versionLabel,
      minAmountPeso: money(new Decimal(dto.minAmountPeso)),
      maxAmountPeso: money(new Decimal(dto.maxAmountPeso)),
      allowedTermsMonths: dto.allowedTermsMonths,
      interestMethod: dto.interestMethod,
      nominalMonthlyRatePercent: new Decimal(dto.nominalMonthlyRatePercent).toFixed(2),
      feePercent: new Decimal(dto.feePercent).toFixed(2),
      latePenaltyMonthlyPercent: new Decimal(dto.latePenaltyMonthlyPercent).toFixed(2),
      status: 'draft',
      effectiveFrom: new Date(),
      createdAt: new Date(),
    };
    this.store.productTermsVersions.push(version);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: product.entityId, action: 'pricing.terms_draft_created', recordType: 'product_terms_version', recordId: version.id, metadata: { productId, versionLabel: dto.versionLabel, interestMethod: dto.interestMethod } });
    return version;
  }

  activateVersion(actor: AuthenticatedUser, versionId: string): ProductTermsVersionRecord {
    const version = this.store.productTermsVersions.find((row) => row.id === versionId);
    if (!version) throw new NotFoundException('Terms version not found.');
    this.assertScope(actor, version.entityId);
    for (const row of this.store.productTermsVersions) {
      if (row.productId === version.productId && row.status === 'active') row.status = 'superseded';
    }
    version.status = 'active';
    version.effectiveFrom = new Date();
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: version.entityId, action: 'pricing.terms_activated', recordType: 'product_terms_version', recordId: version.id, metadata: { productId: version.productId, versionLabel: version.versionLabel } });
    return version;
  }

  private computeSchedule(terms: ProductTermsVersionRecord, principal: Decimal, months: number): ScheduleRowRecord[] {
    const rate = new Decimal(terms.nominalMonthlyRatePercent).div(100);
    const feeTotal = round2(principal.mul(terms.feePercent).div(100));
    const rows: ScheduleRowRecord[] = [];
    let outstanding = principal;
    let principalPaid = new Decimal(0);
    let feePaid = new Decimal(0);
    const now = new Date();

    for (let i = 0; i < months; i += 1) {
      const isLast = i === months - 1;
      const principalDue = isLast
        ? principal.minus(principalPaid)
        : round2(principal.div(months));
      const interestDue = round2((terms.interestMethod === 'flat' ? principal : outstanding).mul(rate));
      const feeDue = isLast
        ? feeTotal.minus(feePaid)
        : round2(feeTotal.div(months));
      const totalDue = principalDue.plus(interestDue).plus(feeDue);
      const due = new Date(now.getFullYear(), now.getMonth() + i + 1, now.getDate());
      rows.push({
        index: i + 1,
        dueDate: due.toISOString().slice(0, 10),
        principalDue: money(principalDue),
        interestDue: money(interestDue),
        feeDue: money(feeDue),
        totalDue: money(totalDue),
      });
      principalPaid = principalPaid.plus(principalDue);
      feePaid = feePaid.plus(feeDue);
      outstanding = principal.minus(principalPaid);
    }
    return rows;
  }

  private solveEirMonthlyPercent(principal: Decimal, schedule: ScheduleRowRecord[]): string {
    const payments = schedule.map((row) => Number(row.totalDue));
    const target = principal.toNumber();
    const total = payments.reduce((a, b) => a + b, 0);
    if (total <= target) return '0.0000';
    const pv = (rate: number) =>
      payments.reduce((sum, pay, idx) => sum + pay / Math.pow(1 + rate, idx + 1), 0) - target;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (pv(mid) > 0) lo = mid;
      else hi = mid;
    }
    return ((lo + hi) / 2 * 100).toFixed(4);
  }

  quote(user: AuthenticatedUser, dto: QuoteDto) {
    this.assertScope(user, dto.entityId);
    const product = this.getProductOrThrow(dto.productId);
    if (product.entityId !== dto.entityId) throw new NotFoundException('Product not found for this entity.');
    const terms = this.activeTerms(product.id);
    const principal = new Decimal(dto.amountPeso);
    if (principal.lessThan(terms.minAmountPeso) || principal.greaterThan(terms.maxAmountPeso)) {
      throw new BadRequestException(`Amount must be between ${terms.minAmountPeso} and ${terms.maxAmountPeso} for this product.`);
    }
    if (!terms.allowedTermsMonths.includes(dto.months)) {
      throw new BadRequestException(`Term ${dto.months} months is not allowed for this product. Allowed: ${terms.allowedTermsMonths.join(', ')}.`);
    }

    const schedule = this.computeSchedule(terms, principal, dto.months);
    const totalPayable = schedule.reduce((sum, row) => sum.plus(row.totalDue), new Decimal(0));
    const financeCharge = totalPayable.minus(principal);
    const eir = this.solveEirMonthlyPercent(principal, schedule);
    const covered = product.kind === 'cash' && principal.lessThanOrEqualTo(10000) && dto.months <= 4;
    const violations: string[] = [];
    if (covered) {
      if (new Decimal(terms.nominalMonthlyRatePercent).greaterThan(6)) {
        violations.push(`Nominal interest ${terms.nominalMonthlyRatePercent}%/mo exceeds the 6%/mo ceiling (SEC MC 14).`);
      }
      if (new Decimal(eir).greaterThan(12)) {
        violations.push(`Effective interest ${eir}%/mo exceeds the 12%/mo ceiling (SEC MC 14).`);
      }
      if (new Decimal(terms.latePenaltyMonthlyPercent).greaterThan(5)) {
        violations.push(`Late penalty ${terms.latePenaltyMonthlyPercent}%/mo exceeds the 5%/mo ceiling (SEC MC 14).`);
      }
      if (financeCharge.greaterThan(principal)) {
        violations.push('Finance charge exceeds 100% of the amount borrowed (SEC MC 14 total cost cap).');
      }
    }

    return {
      entityId: dto.entityId,
      productId: product.id,
      productCode: product.code,
      productKind: product.kind,
      termsVersionId: terms.id,
      interestMethod: terms.interestMethod,
      amountPeso: money(principal),
      months: dto.months,
      nirMonthlyPercent: terms.nominalMonthlyRatePercent,
      eirMonthlyPercent: eir,
      feePercent: terms.feePercent,
      financeChargePeso: money(financeCharge),
      totalPayablePeso: money(totalPayable),
      monthlyPaymentPeso: schedule[0]?.totalDue ?? '0.00',
      schedule,
      coverage: {
        covered,
        reason: covered
          ? 'Unsecured general-purpose cash loan ≤ ₱10,000 and ≤ 4 months (SEC MC 14 s.2025).'
          : 'Outside SEC MC 14 coverage (amount, tenor, or secured/item product); RA 11765 responsible pricing and RA 3765 disclosure still apply.',
      },
      caps: { allowed: violations.length === 0, violations },
      sample: true,
    };
  }

  createDisclosure(user: AuthenticatedUser, dto: CreateDisclosureDto): DisclosureRecord {
    const q = this.quote(user, dto);
    if (!q.caps.allowed) {
      throw new BadRequestException(`Offer blocked by regulatory ceilings: ${q.caps.violations.join(' ')}`);
    }
    const personId = dto.personId ?? this.identity.getOrCreatePerson(user).id;
    const core = {
      entityId: q.entityId,
      productId: q.productId,
      termsVersionId: q.termsVersionId,
      amountPeso: q.amountPeso,
      months: q.months,
      financeChargePeso: q.financeChargePeso,
      totalPayablePeso: q.totalPayablePeso,
      nirMonthlyPercent: q.nirMonthlyPercent,
      eirMonthlyPercent: q.eirMonthlyPercent,
      schedule: q.schedule,
    };
    const record: DisclosureRecord = {
      id: this.store.nextId('disc'),
      entityId: q.entityId,
      personId,
      productId: q.productId,
      termsVersionId: q.termsVersionId,
      amountPeso: q.amountPeso,
      months: q.months,
      financeChargePeso: q.financeChargePeso,
      totalPayablePeso: q.totalPayablePeso,
      nirMonthlyPercent: q.nirMonthlyPercent,
      eirMonthlyPercent: q.eirMonthlyPercent,
      monthlyPaymentPeso: q.monthlyPaymentPeso,
      schedule: q.schedule,
      coverage: q.coverage,
      caps: q.caps,
      contentHash: createHash('sha256').update(JSON.stringify(core)).digest('hex'),
      createdAt: new Date(),
    };
    this.store.disclosures.push(record);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: q.entityId,
      action: 'pricing.disclosure_created',
      recordType: 'disclosure_statement',
      recordId: record.id,
      metadata: { productId: q.productId, amountPeso: q.amountPeso, months: q.months, covered: q.coverage.covered },
    });
    return record;
  }

  private assertDisclosureAccess(user: AuthenticatedUser, record: DisclosureRecord): void {
    const person = this.store.persons.find((row) => row.userId === user.id);
    const own = person && record.personId === person.id;
    const staff = user.entityIds.includes(record.entityId) && user.permissions.includes('pricing:read') && !user.roles.includes('borrower');
    if (!own && !staff) throw new ForbiddenException('Not allowed to access this disclosure.');
  }

  getDisclosure(user: AuthenticatedUser, id: string): DisclosureRecord {
    const record = this.store.disclosures.find((row) => row.id === id);
    if (!record) throw new NotFoundException('Disclosure not found.');
    this.assertDisclosureAccess(user, record);
    return record;
  }

  acknowledgeDisclosure(user: AuthenticatedUser, id: string): DisclosureRecord {
    const record = this.getDisclosure(user, id);
    const person = this.store.persons.find((row) => row.userId === user.id);
    if (!person || record.personId !== person.id) {
      throw new ForbiddenException('Only the borrower can acknowledge this disclosure.');
    }
    if (!record.acknowledgedAt) record.acknowledgedAt = new Date();
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: record.entityId, action: 'pricing.disclosure_acknowledged', recordType: 'disclosure_statement', recordId: record.id });
    return record;
  }
}
