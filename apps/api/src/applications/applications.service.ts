import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import Decimal from 'decimal.js';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { ApprovalLimitsService } from '../entities/approval-limits.service';
import { IdentityService } from '../identity/identity.service';
import { PricingService } from '../pricing/pricing.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AffordabilityAssessmentRecord,
  ApplicationStatusHistoryRecord,
  ApprovalDecisionRecord,
  LoanApplicationRecord,
  LoanApplicationStatus,
  StoreService,
} from '../store/store.service';
import { AffordabilityDto, AppealApplicationDto, ApproveApplicationDto, CreateApplicationDto, RejectApplicationDto } from './dto';

Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP });

function money(value: Decimal): string {
  return value.toDecimalPlaces(2).toFixed(2);
}

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
    private readonly pricing: PricingService,
    private readonly approvalLimits: ApprovalLimitsService,
    private readonly auth: AuthService,
    private readonly notifications: NotificationsService,
  ) {}

  private transition(app: LoanApplicationRecord, to: LoanApplicationStatus, actor: AuthenticatedUser, reason?: string): void {
    const from = app.status;
    app.status = to;
    app.updatedAt = new Date();
    const history: ApplicationStatusHistoryRecord = {
      id: this.store.nextId('hist'),
      applicationId: app.id,
      entityId: app.entityId,
      fromStatus: from,
      toStatus: to,
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      reason,
      createdAt: new Date(),
    };
    this.store.applicationStatusHistory.push(history);
  }

  private getOrThrow(id: string): LoanApplicationRecord {
    const app = this.store.loanApplications.find((row) => row.id === id);
    if (!app) throw new NotFoundException('Application not found.');
    return app;
  }

  private ownPerson(user: AuthenticatedUser) {
    return this.store.persons.find((row) => row.userId === user.id);
  }

  private assertOwn(user: AuthenticatedUser, app: LoanApplicationRecord): void {
    const person = this.ownPerson(user);
    if (!person || app.personId !== person.id) {
      throw new ForbiddenException('This application belongs to another borrower.');
    }
  }

  private assertStaffScope(user: AuthenticatedUser, app: LoanApplicationRecord): void {
    if (!user.entityIds.includes(app.entityId)) {
      throw new ForbiddenException('User is not assigned to this entity.');
    }
  }

  private assertViewAccess(user: AuthenticatedUser, app: LoanApplicationRecord): void {
    const person = this.ownPerson(user);
    const own = person && app.personId === person.id;
    const staff = user.permissions.includes('applications:approve') && user.entityIds.includes(app.entityId);
    if (!own && !staff) throw new ForbiddenException('Not allowed to access this application.');
  }

  createDraft(user: AuthenticatedUser, dto: CreateApplicationDto): LoanApplicationRecord {
    const quote = this.pricing.quote(user, {
      entityId: dto.entityId,
      productId: dto.productId,
      amountPeso: dto.amountPeso,
      months: dto.months,
    });
    const person = this.identity.getOrCreatePerson(user);
    const now = new Date();
    const app: LoanApplicationRecord = {
      id: this.store.nextId('app'),
      entityId: dto.entityId,
      personId: person.id,
      createdByUserId: user.id,
      productId: dto.productId,
      termsVersionId: quote.termsVersionId,
      amountPeso: new Decimal(dto.amountPeso).toDecimalPlaces(2).toFixed(2),
      months: dto.months,
      purpose: dto.purpose,
      status: 'draft',
      quoteSnapshot: {
        monthlyPaymentPeso: quote.monthlyPaymentPeso,
        totalPayablePeso: quote.totalPayablePeso,
        financeChargePeso: quote.financeChargePeso,
        eirMonthlyPercent: quote.eirMonthlyPercent,
      },
      createdAt: now,
      updatedAt: now,
    };
    this.store.loanApplications.push(app);
    this.transition(app, 'draft', user);
    // transition() records from the pre-set status; fix the first history row to a true creation row.
    const first = [...this.store.applicationStatusHistory].reverse().find((row) => row.applicationId === app.id);
    if (first) first.fromStatus = null;
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: app.entityId, action: 'application.draft_created', recordType: 'loan_application', recordId: app.id, metadata: { productId: dto.productId, months: dto.months } });
    return app;
  }

  list(user: AuthenticatedUser, filters: { entityId?: string; status?: string }): LoanApplicationRecord[] {
    const staff = user.permissions.includes('applications:approve');
    const person = this.ownPerson(user);
    return this.store.loanApplications.filter((app) => {
      const inScope = staff ? user.entityIds.includes(app.entityId) : person !== undefined && app.personId === person.id;
      return inScope && (!filters.entityId || app.entityId === filters.entityId) && (!filters.status || app.status === filters.status);
    });
  }

  getForUser(user: AuthenticatedUser, id: string): LoanApplicationRecord {
    const app = this.getOrThrow(id);
    this.assertViewAccess(user, app);
    return app;
  }

  assessAffordability(user: AuthenticatedUser, id: string, dto: AffordabilityDto): AffordabilityAssessmentRecord {
    const app = this.getOrThrow(id);
    this.assertOwn(user, app);
    if (app.status !== 'draft') throw new ConflictException('Affordability can only be assessed on a draft application.');
    const quote = this.pricing.quote(user, {
      entityId: app.entityId,
      productId: app.productId,
      amountPeso: Number(app.amountPeso),
      months: app.months,
    });
    const income = new Decimal(dto.monthlyIncomePeso);
    const disposable = income.minus(dto.existingDebtsPeso).minus(dto.livingExpensesPeso);
    const monthly = new Decimal(quote.monthlyPaymentPeso);
    const pass = disposable.greaterThanOrEqualTo(monthly);
    const reasonCodes: string[] = [];
    if (!pass) {
      reasonCodes.push('insufficient_capacity');
      if (disposable.lessThan(0)) reasonCodes.push('negative_disposable_capacity');
    }
    const assessment: AffordabilityAssessmentRecord = {
      id: this.store.nextId('afford'),
      applicationId: app.id,
      entityId: app.entityId,
      monthlyIncomePeso: money(income),
      existingDebtsPeso: money(new Decimal(dto.existingDebtsPeso)),
      livingExpensesPeso: money(new Decimal(dto.livingExpensesPeso)),
      disposableCapacityPeso: money(disposable),
      monthlyPaymentPeso: quote.monthlyPaymentPeso,
      result: pass ? 'pass' : 'fail',
      reasonCodes,
      ruleSetVersion: 'affordability-v1 (SAMPLE — policy pending D-08)',
      createdAt: new Date(),
    };
    this.store.affordabilityAssessments.push(assessment);
    app.affordabilityAssessmentId = assessment.id;
    app.updatedAt = new Date();
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: app.entityId, action: 'application.affordability_assessed', recordType: 'affordability_assessment', recordId: assessment.id, metadata: { result: assessment.result } });
    return assessment;
  }

  submit(user: AuthenticatedUser, id: string): LoanApplicationRecord {
    const app = this.getOrThrow(id);
    this.assertOwn(user, app);
    if (app.status !== 'draft') throw new ConflictException('Only a draft application can be submitted.');
    const assessment = this.store.affordabilityAssessments.find((row) => row.id === app.affordabilityAssessmentId);
    if (!assessment) throw new BadRequestException('Complete the affordability assessment before submitting.');
    const disclosure = this.pricing.createDisclosure(user, {
      entityId: app.entityId,
      productId: app.productId,
      amountPeso: Number(app.amountPeso),
      months: app.months,
    });
    app.disclosureId = disclosure.id;
    if (assessment.result === 'fail') {
      app.rejectionReason = 'Insufficient capacity to pay (affordability assessment)';
      this.transition(app, 'rejected', user, app.rejectionReason);
    } else {
      this.transition(app, 'submitted', user);
    }
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: app.entityId, action: 'application.submitted', recordType: 'loan_application', recordId: app.id, metadata: { result: assessment.result } });
    this.notifications.notify({
      entityId: app.entityId,
      personId: app.personId,
      type: assessment.result === 'fail' ? 'application_rejected' : 'application_submitted',
      title: assessment.result === 'fail' ? 'Application declined' : 'Application submitted',
      body: assessment.result === 'fail' ? app.rejectionReason ?? 'Your application was declined.' : 'We received your application and will review it next.',
    });
    return app;
  }

  markOfferReady(actor: AuthenticatedUser, id: string): LoanApplicationRecord {
    const app = this.getOrThrow(id);
    this.assertStaffScope(actor, app);
    if (app.status !== 'submitted') throw new ConflictException('Only a submitted application can move to offer ready.');
    this.transition(app, 'offer_ready', actor);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: app.entityId, action: 'application.offer_ready', recordType: 'loan_application', recordId: app.id });
    return app;
  }

  private recordDecision(app: LoanApplicationRecord, actor: AuthenticatedUser, decision: 'approved' | 'rejected', limitCheck: ApprovalDecisionRecord['limitCheck'], reason?: string): void {
    const stepOrder = this.store.approvalRecords.filter((row) => row.applicationId === app.id).length + 1;
    this.store.approvalRecords.push({
      id: this.store.nextId('appr'),
      applicationId: app.id,
      entityId: app.entityId,
      stepOrder,
      approverUserId: actor.id,
      approverLabel: actor.displayName,
      decision,
      reason,
      amountPeso: app.amountPeso,
      limitCheck,
      createdAt: new Date(),
    });
  }

  approve(actor: AuthenticatedUser, id: string, dto: ApproveApplicationDto): LoanApplicationRecord {
    const app = this.getOrThrow(id);
    this.assertStaffScope(actor, app);
    if (['submitted', 'offer_ready', 'appeal_review'].indexOf(app.status) < 0) {
      throw new ConflictException('Application is not awaiting an approval decision.');
    }
    if (actor.id === app.createdByUserId) {
      throw new ForbiddenException('Maker-checker: the creator cannot approve their own application.');
    }
    const disclosure = app.disclosureId
      ? this.store.disclosures.find((row) => row.id === app.disclosureId)
      : undefined;
    if (!disclosure?.acknowledgedAt) {
      throw new BadRequestException('The borrower must acknowledge the disclosure before approval.');
    }
    const limitCheck = this.approvalLimits.check(actor, app.entityId, Number(app.amountPeso));
    if (!limitCheck.allowed) {
      throw new BadRequestException(limitCheck.reason);
    }
    if (limitCheck.requiresCoApproval) {
      if (!dto.coApproverUserId) {
        throw new BadRequestException('Co-approval is required at this amount. Provide coApproverUserId.');
      }
      if (dto.coApproverUserId === actor.id || dto.coApproverUserId === app.createdByUserId) {
        throw new ForbiddenException('Co-approver must be a different person from the maker and first approver.');
      }
      const coUser = this.store.users.find((row) => row.id === dto.coApproverUserId);
      if (!coUser) throw new BadRequestException('Co-approver user not found.');
      const coContext = this.auth.buildContext(coUser);
      if (!coContext.permissions.includes('applications:approve') || !coContext.entityIds.includes(app.entityId)) {
        throw new ForbiddenException('Co-approver lacks approval permission for this entity.');
      }
      this.recordDecision(app, actor, 'approved', limitCheck);
      this.recordDecision(app, { ...coContext }, 'approved', limitCheck);
    } else {
      this.recordDecision(app, actor, 'approved', limitCheck);
    }
    this.transition(app, 'approved', actor);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: app.entityId, action: 'application.approved', recordType: 'loan_application', recordId: app.id, metadata: { requiresCoApproval: limitCheck.requiresCoApproval } });
    this.notifications.notify({ entityId: app.entityId, personId: app.personId, type: 'application_approved', title: 'Application approved', body: 'Your loan application was approved. Watch for disbursement updates.' });
    return app;
  }

  reject(actor: AuthenticatedUser, id: string, dto: RejectApplicationDto): LoanApplicationRecord {
    const app = this.getOrThrow(id);
    this.assertStaffScope(actor, app);
    if (['submitted', 'offer_ready', 'appeal_review'].indexOf(app.status) < 0) {
      throw new ConflictException('Application is not awaiting a decision.');
    }
    if (actor.id === app.createdByUserId) {
      throw new ForbiddenException('Maker-checker: the creator cannot reject their own application.');
    }
    const limitCheck = this.approvalLimits.check(actor, app.entityId, Number(app.amountPeso));
    this.recordDecision(app, actor, 'rejected', limitCheck, dto.reason);
    app.rejectionReason = dto.reason;
    this.transition(app, 'rejected', actor, dto.reason);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: app.entityId, action: 'application.rejected', recordType: 'loan_application', recordId: app.id, metadata: { reason: dto.reason } });
    this.notifications.notify({ entityId: app.entityId, personId: app.personId, type: 'application_rejected', title: 'Application declined', body: dto.reason });
    return app;
  }

  appeal(user: AuthenticatedUser, id: string, dto: AppealApplicationDto): LoanApplicationRecord {
    const app = this.getOrThrow(id);
    this.assertOwn(user, app);
    if (app.status !== 'rejected') throw new ConflictException('Only a rejected application can be appealed.');
    this.transition(app, 'appeal_review', user, dto.message);
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: app.entityId, action: 'application.appealed', recordType: 'loan_application', recordId: app.id });
    return app;
  }
}
