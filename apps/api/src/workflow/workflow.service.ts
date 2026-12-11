import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { AccessService } from '../access/access.service';
import {
  ApprovalPolicyRecord,
  CollectionStatus,
  StoreService,
  WorkflowActionRecord,
  WorkflowApplicationRecord,
  WorkflowCollectionActivityRecord,
  WorkflowConfigRecord,
  WorkflowKind,
  WorkflowPaymentRecord,
  WorkflowStatus,
} from '../store/store.service';
import {
  CollectionActivityDto,
  CreateApplicationDto,
  DisburseDto,
  DownPaymentDto,
  FinalDecisionDto,
  InvestigationDto,
  ManagerDecisionDto,
  RecommendDto,
  RecordPaymentDto,
  ReleaseDto,
  ReversePaymentDto,
} from './dto';

const MONTH_MS = 30 * 86_400_000;
const EPSILON = 0.005;

const STATUS_LABELS: Record<WorkflowStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  pending_investigation: 'Pending investigation',
  pending_evaluation: 'Pending evaluation',
  recommended: 'Recommended',
  pending_manager: 'Pending manager approval',
  pending_final: 'Pending final approval',
  approved: 'Approved',
  pending_release: 'Approved — pending release',
  pending_disbursement: 'Approved — pending disbursement',
  released: 'Released',
  active: 'Active',
  paid: 'Paid',
  overdue: 'Overdue',
  rejected: 'Rejected',
  returned: 'Returned for correction',
};

function centavos(value: string | number): number {
  return Math.round(Number(value) * 100);
}

function peso(value: number): string {
  return (Math.round(value) / 100).toFixed(2);
}

function addMonths(from: Date, months: number): Date {
  return new Date(from.getTime() + months * MONTH_MS);
}

@Injectable()
export class WorkflowService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
  ) {}

  private isAdmin(user: AuthenticatedUser): boolean {
    return user.roles.some((role) => role === 'super_admin' || role === 'sys_admin');
  }

  private isCreator(user: AuthenticatedUser, app: WorkflowApplicationRecord): boolean {
    return app.createdByUserId === user.id;
  }

  private branchOf(user: AuthenticatedUser): string | undefined {
    return this.access.branchOf(user);
  }

  private visible(user: AuthenticatedUser, app: WorkflowApplicationRecord): boolean {
    if (this.isAdmin(user)) return true;
    const scope = this.access.scopeFor(user, 'applications');
    if (scope === 'all') return true;
    if (scope === 'branch') return !this.branchOf(user) || app.branchId === this.branchOf(user);
    if (scope === 'own') return app.createdByUserId === user.id || app.assignedInvestigatorId === user.id || app.assignedAnalystId === user.id;
    if (scope === 'assigned') {
      return (
        app.createdByUserId === user.id ||
        app.assignedInvestigatorId === user.id ||
        app.assignedAnalystId === user.id ||
        (app.status === 'pending_investigation' && !app.assignedInvestigatorId) ||
        (app.status === 'pending_evaluation' && !app.assignedAnalystId)
      );
    }
    return this.stageFor(user) === app.status;
  }

  private stageFor(user: AuthenticatedUser): WorkflowStatus | undefined {
    if (user.roles.includes('credit_investigator')) return 'pending_investigation';
    if (user.roles.includes('credit_analyst')) return 'pending_evaluation';
    if (user.roles.includes('branch_manager')) return 'pending_manager';
    if (user.roles.includes('senior_approver')) return 'pending_final';
    if (user.roles.includes('cashier')) return 'pending_disbursement';
    if (user.roles.includes('collection_officer')) return 'overdue';
    return undefined;
  }

  private assertVisible(user: AuthenticatedUser, app: WorkflowApplicationRecord): void {
    if (!this.visible(user, app)) throw new ForbiddenException('This application is outside your access scope.');
  }

  private find(appId: string): WorkflowApplicationRecord {
    const app = this.store.workflowApplications.find((row) => row.id === appId || row.reference === appId);
    if (!app) throw new NotFoundException('Application not found.');
    return app;
  }

  private pushAction(
    user: AuthenticatedUser,
    app: WorkflowApplicationRecord,
    stage: string,
    action: WorkflowActionRecord['action'],
    comments?: string,
    extra: Partial<WorkflowActionRecord> = {},
  ): void {
    this.store.workflowActions.push({
      id: this.store.nextId('wact'),
      applicationId: app.id,
      entityId: app.entityId,
      stage,
      action,
      actorUserId: user.id,
      actorLabel: user.displayName,
      actorRole: user.roles[0],
      comments,
      ipAddress: undefined,
      createdAt: new Date(),
      ...extra,
    });
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: app.entityId,
      action: `workflow.${action}`,
      recordType: 'workflow_application',
      recordId: app.id,
      metadata: {
        reference: app.reference,
        kind: app.kind,
        status: app.status,
        stage,
        comments,
        ...extra,
      },
    });
  }

  private hasApproval(app: WorkflowApplicationRecord): boolean {
    return (
      (app.managerDecision && app.managerDecision.decision === 'recommend') ||
      (app.finalDecision && app.finalDecision.decision === 'recommend')
    ) as boolean;
  }

  private managerLimit(entityId: string, kind: WorkflowKind): number {
    const policy = this.store.approvalPolicies
      .filter((row) => row.entityId === entityId && row.kind === kind && row.stage === 'manager' && row.active)
      .sort((a, b) => Number(b.maxAmountPeso) - Number(a.maxAmountPeso))[0];
    return policy ? centavos(policy.maxAmountPeso) : centavos(kind === 'cash' ? 50000 : 30000);
  }

  private finalLimit(entityId: string, kind: WorkflowKind): number {
    const policy = this.store.approvalPolicies
      .filter((row) => row.entityId === entityId && row.kind === kind && row.stage === 'final' && row.active)
      .sort((a, b) => Number(b.maxAmountPeso) - Number(a.maxAmountPeso))[0];
    return policy ? centavos(policy.maxAmountPeso) : centavos(kind === 'cash' ? 100000 : 150000);
  }

  private requiredDownPayment(app: WorkflowApplicationRecord): number {
    return app.items.reduce((sum, item) => sum + centavos(item.downPaymentPeso), 0);
  }

  private totalPayable(app: WorkflowApplicationRecord): number {
    if (app.kind === 'item') {
      return app.items.reduce((sum, item) => sum + centavos(item.amountFinancedPeso), 0);
    }
    return centavos(app.amountPeso);
  }

  private paidToDate(app: WorkflowApplicationRecord): number {
    return app.payments
      .filter((payment) => payment.kind !== 'down_payment' && payment.status !== 'reversed')
      .reduce((sum, payment) => sum + centavos(payment.amountPeso), 0);
  }

  /** Flat monthly amortization schedule shared by the Loans, Payments and Collections demo screens. */
  private scheduleFor(app: WorkflowApplicationRecord) {
    const principal = app.kind === 'item' ? this.totalPayable(app) : centavos(app.amountPeso);
    const rate = app.kind === 'item'
      ? Number(this.store.workflowConfig.itemFinancing.monthlyRatePercent)
      : Number(this.store.workflowConfig.cashProduct.monthlyRatePercent);
    const principalDue = principal / app.months;
    const interestDue = (principal * rate) / 100;
    const totalDue = principalDue + interestDue;
    const first = app.firstDueDate ?? app.disbursedAt ?? app.releasedAt ?? app.createdAt;
    const now = Date.now();
    let remaining = this.paidToDate(app);
    return Array.from({ length: app.months }, (_, index) => {
      const due = new Date(first.getTime() + index * MONTH_MS);
      const paid = Math.min(Math.max(remaining, 0), totalDue);
      remaining -= paid;
      const status = paid >= totalDue - 1 ? 'paid' : paid > 0 ? 'partial' : due.getTime() < now ? 'overdue' : 'unpaid';
      return {
        index: index + 1,
        dueDate: due.toISOString().slice(0, 10),
        principalDue: peso(principalDue),
        interestDue: peso(interestDue),
        totalDue: peso(totalDue),
        paidPeso: peso(paid),
        balancePeso: peso(totalDue - paid),
        status,
      };
    });
  }

  private nextUnpaidDue(app: WorkflowApplicationRecord): Date | undefined {
    const row = this.scheduleFor(app).find((entry) => entry.status !== 'paid');
    return row ? new Date(`${row.dueDate}T00:00:00`) : undefined;
  }

  private collectionStatusFor(app: WorkflowApplicationRecord): CollectionStatus {
    if (app.collectionStatus) return app.collectionStatus;
    const balance = this.totalPayable(app) - this.paidToDate(app);
    if (balance <= EPSILON) return 'fully_paid';
    const next = this.nextUnpaidDue(app);
    if (!next) return 'current';
    const days = Math.floor((next.getTime() - Date.now()) / 86_400_000);
    if (days < 0) return this.paidToDate(app) > 0 ? 'partially_paid' : 'overdue';
    if (days === 0) return 'due_today';
    if (days <= 7) return 'due_soon';
    return 'current';
  }

  private monthlyAmortization(app: WorkflowApplicationRecord): number {
    const principal = app.kind === 'item' ? this.totalPayable(app) : centavos(app.amountPeso);
    const rate = app.kind === 'item' ? Number(this.store.workflowConfig.itemFinancing.monthlyRatePercent) : Number(this.store.workflowConfig.cashProduct.monthlyRatePercent);
    return Math.round((principal * (1 + (rate / 100) * app.months)) / app.months);
  }

  private approvalInfo(app: WorkflowApplicationRecord) {
    const amount = centavos(app.amountPeso);
    const managerLimit = this.managerLimit(app.entityId, app.kind);
    const finalLimit = this.finalLimit(app.entityId, app.kind);
    return {
      amountPeso: peso(amount),
      managerLimitPeso: peso(managerLimit),
      finalLimitPeso: peso(finalLimit),
      withinManager: amount <= managerLimit,
      withinFinal: amount <= finalLimit,
      requiresFinal: amount > managerLimit,
    };
  }

  private can(user: AuthenticatedUser, app: WorkflowApplicationRecord) {
    const roles = user.roles;
    const creator = this.isCreator(user, app);
    const approval = this.hasApproval(app);
    const amount = centavos(app.amountPeso);
    const managerLimit = this.managerLimit(app.entityId, app.kind);
    const finalLimit = this.finalLimit(app.entityId, app.kind);
    const branchMatch = !this.branchOf(user) || app.branchId === this.branchOf(user);
    const downPaid = Boolean(app.downPaymentConfirmedAt);
    return {
      submit: ['draft', 'returned'].includes(app.status) && (creator || this.isAdmin(user)),
      investigate: app.status === 'pending_investigation' && roles.includes('credit_investigator') && !creator,
      recommend: app.status === 'pending_evaluation' && roles.includes('credit_analyst') && !creator,
      managerDecision: app.status === 'pending_manager' && roles.includes('branch_manager') && !creator && branchMatch,
      managerCanApprove: app.status === 'pending_manager' && roles.includes('branch_manager') && !creator && branchMatch && amount <= managerLimit,
      managerMustEndorse: app.status === 'pending_manager' && roles.includes('branch_manager') && !creator && branchMatch && amount > managerLimit,
      finalDecision: app.status === 'pending_final' && roles.includes('senior_approver') && !creator && amount <= finalLimit,
      finalWithinLimit: amount <= finalLimit,
      downPayment: app.kind === 'item' && app.status === 'pending_release' && roles.includes('cashier') && !creator && approval && !downPaid,
      release: app.kind === 'item' && app.status === 'pending_release' && roles.includes('cashier') && !creator && approval && downPaid,
      disburse: app.kind === 'cash' && app.status === 'pending_disbursement' && roles.includes('cashier') && !creator && approval,
      recordPayment: ['active', 'overdue', 'released'].includes(app.status) && (roles.includes('cashier') || roles.includes('collection_officer')),
      approvalComplete: approval,
      downPaymentConfirmed: downPaid,
      branchMatch,
    };
  }

  private summary(app: WorkflowApplicationRecord) {
    const approval = this.approvalInfo(app);
    const paid = this.paidToDate(app);
    const payable = this.totalPayable(app);
    return {
      ...app,
      statusLabel: STATUS_LABELS[app.status] ?? app.status,
      monthlyAmortizationPeso: peso(this.monthlyAmortization(app)),
      totalPayablePeso: peso(payable),
      paidToDatePeso: peso(paid),
      balancePeso: peso(Math.max(payable - paid, 0)),
      approval,
      downPaymentRequiredPeso: peso(this.requiredDownPayment(app)),
      nextDueDate: this.nextUnpaidDue(app)?.toISOString(),
      collectionStatus: this.collectionStatusFor(app),
    };
  }

  private actionView(app: WorkflowApplicationRecord) {
    return this.store.workflowActions
      .filter((row) => row.applicationId === app.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((row) => ({
        id: row.id,
        stage: row.stage,
        action: row.action,
        actorLabel: row.actorLabel,
        actorRole: row.actorRole,
        comments: row.comments,
        level: row.level,
        amountPeso: row.amountPeso,
        authorityLimitPeso: row.authorityLimitPeso,
        createdAt: row.createdAt,
      }));
  }

  list(user: AuthenticatedUser, query: { kind?: string; status?: string; q?: string } = {}) {
    let rows = this.store.workflowApplications.filter((app) => this.visible(user, app));
    if (query.kind === 'cash' || query.kind === 'item') rows = rows.filter((app) => app.kind === query.kind);
    if (query.status) rows = rows.filter((app) => app.status === query.status);
    const q = (query.q ?? '').trim().toLowerCase();
    if (q) {
      rows = rows.filter((app) =>
        [app.reference, app.borrowerName, app.productName, app.purpose ?? '']
          .some((value) => value.toLowerCase().includes(q)),
      );
    }
    return rows
      .slice()
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((app) => this.summary(app));
  }

  detail(user: AuthenticatedUser, appId: string) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    return {
      application: this.summary(app),
      timeline: this.actionView(app),
      actions: this.can(user, app),
      schedule: this.scheduleFor(app),
      documents: this.store.kycDocuments
        .filter((doc) => doc.personId === app.borrowerPersonId)
        .map((doc) => ({
          id: doc.id,
          docType: doc.docType,
          fileName: doc.fileName,
          status: doc.status,
          remarks: doc.remarks ?? doc.rejectionReason,
          reviewedAt: doc.reviewedAt,
          expiresAt: doc.expiresAt,
          createdAt: doc.createdAt,
        })),
      collectionActivities: this.store.workflowCollectionActivities
        .filter((row) => row.applicationId === app.id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      currentUser: { id: user.id, displayName: user.displayName, roles: user.roles },
    };
  }

  create(user: AuthenticatedUser, dto: CreateApplicationDto) {
    if (!user.permissions.includes('applications:create') && !this.isAdmin(user)) {
      throw new ForbiddenException('Missing permission(s): applications:create');
    }
    const entityId = user.entityIds[0] ?? 'ent_sec_sample';
    const now = new Date();
    const kind: WorkflowKind = dto.kind;
    const branchId = this.branchOf(user) ?? 'BR-MANILA';
    const prefix = kind === 'cash' ? 'CL' : 'AF';
    const count = this.store.workflowApplications.filter((row) => row.kind === kind).length + 1;
    const reference = `${prefix}-2026-${String(count).padStart(3, '0')}`;

    let amountPeso = '0.00';
    let productName = dto.productName ?? (kind === 'cash' ? this.store.workflowConfig.cashProduct.name : 'Appliance & Gadget Financing');
    const items = (dto.items ?? []).map((item) => {
      const catalog = item.catalogItemId ? this.store.catalogItems.find((row) => row.id === item.catalogItemId) : undefined;
      const cash = item.cashPricePeso ?? (catalog ? Number(catalog.cashPricePeso) : 0);
      const ratio = Number(this.store.workflowConfig.itemFinancing.downPaymentPercent) / 100;
      const down = item.downPaymentPeso ?? Math.round(cash * ratio * 100) / 100;
      return {
        catalogItemId: item.catalogItemId,
        name: item.name,
        cashPricePeso: cash.toFixed(2),
        downPaymentPeso: down.toFixed(2),
        amountFinancedPeso: (cash - down).toFixed(2),
        _cash: cash,
        _down: down,
      };
    });

    if (kind === 'cash') {
      const amount = dto.amountPeso ?? 0;
      const config = this.store.workflowConfig.cashProduct;
      if (amount < Number(config.minAmountPeso) || amount > Number(config.maxAmountPeso)) {
        throw new BadRequestException(`Amount must be between ₱${config.minAmountPeso} and ₱${config.maxAmountPeso}.`);
      }
      if (!config.termsMonths.includes(dto.months)) {
        throw new BadRequestException(`Term must be one of ${config.termsMonths.join(', ')} months.`);
      }
      amountPeso = amount.toFixed(2);
      if (!dto.productName) productName = config.name;
    } else {
      if (!items.length) throw new BadRequestException('Add at least one appliance or gadget.');
      if (!dto.items?.length) throw new BadRequestException('Add at least one item.');
      for (const item of items) {
        if (item._down < item._cash * 0.2 - EPSILON) {
          throw new BadRequestException(`${item.name}: down payment must be at least 20% of the cash price.`);
        }
      }
      const financed = items.reduce((sum, item) => sum + (item._cash - item._down), 0);
      if (financed <= 0) throw new BadRequestException('Amount financed must be greater than zero.');
      if (financed > Number(this.store.workflowConfig.itemFinancing.maxFinancedPeso)) {
        throw new BadRequestException('Amount financed exceeds the configured maximum.');
      }
      amountPeso = financed.toFixed(2);
      productName = dto.productName ?? items.map((item) => item.name).join(' + ');
      if (!this.store.workflowConfig.itemFinancing.termsMonths.includes(dto.months)) {
        throw new BadRequestException(`Term must be one of ${this.store.workflowConfig.itemFinancing.termsMonths.join(', ')} months.`);
      }
    }

    // Reuse or create the SAMPLE borrower record.
    let person = this.store.persons.find((row) => row.legalName.toLowerCase() === dto.borrowerName.trim().toLowerCase());
    if (!person) {
      person = {
        id: this.store.nextId('person'),
        legalName: dto.borrowerName.trim(),
        mobile: dto.borrowerMobile,
        email: dto.borrowerEmail,
        createdAt: now,
      };
      this.store.persons.push(person);
      this.store.accounts.push({
        id: this.store.nextId('acc'),
        entityId,
        personId: person.id,
        type: 'borrower',
        status: 'active',
        createdAt: now,
      });
    }

    const app: WorkflowApplicationRecord = {
      id: this.store.nextId('wfa'),
      reference,
      entityId,
      branchId,
      kind,
      borrowerPersonId: person.id,
      borrowerName: dto.borrowerName.trim(),
      borrowerMobile: dto.borrowerMobile ?? person.mobile,
      borrowerEmail: dto.borrowerEmail ?? person.email,
      productId: kind === 'cash' ? 'prod_personal_cash' : undefined,
      productName,
      purpose: dto.purpose,
      items: items.map(({ _cash, _down, ...item }) => item),
      amountPeso,
      months: dto.months,
      status: 'draft',
      createdByUserId: user.id,
      revision: 1,
      payments: [],
      createdAt: now,
      updatedAt: now,
    };
    this.store.workflowApplications.push(app);
    this.pushAction(user, app, user.roles[0] ?? 'loan_officer', 'created', 'Application encoded as a draft (SAMPLE).');
    return this.detail(user, app.id);
  }

  submit(user: AuthenticatedUser, appId: string) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).submit) {
      throw new ForbiddenException('Only the creating officer can submit this application, and only from draft or returned status.');
    }
    const resubmit = app.status === 'returned';
    app.status = 'pending_investigation';
    app.returnReason = undefined;
    if (resubmit) {
      app.revision += 1;
      app.investigation = undefined;
      app.evaluation = undefined;
      app.managerDecision = undefined;
      app.finalDecision = undefined;
      app.rejectionReason = undefined;
    }
    if (!app.assignedInvestigatorId) app.assignedInvestigatorId = this.pickUserForRole('credit_investigator');
    app.updatedAt = new Date();
    this.pushAction(
      user,
      app,
      user.roles[0] ?? 'loan_officer',
      resubmit ? 'resubmitted' : 'submitted',
      resubmit ? 'Corrected documents resubmitted for investigation.' : 'Application submitted for credit investigation.',
    );
    return this.detail(user, app.id);
  }

  investigate(user: AuthenticatedUser, appId: string, dto: InvestigationDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).investigate) {
      throw new ForbiddenException('Only an assigned Credit Investigator can record the investigation at this stage.');
    }
    app.investigation = {
      decision: dto.decision,
      comments: dto.comments,
      riskScore: dto.riskScore,
      byUserId: user.id,
      byLabel: user.displayName,
      at: new Date(),
    };
    app.assignedInvestigatorId = user.id;
    if (dto.decision === 'flagged') {
      app.status = 'returned';
      app.returnReason = dto.comments;
    } else {
      app.status = 'pending_evaluation';
      app.assignedAnalystId = this.pickUserForRole('credit_analyst');
    }
    app.updatedAt = new Date();
    this.pushAction(
      user,
      app,
      'credit_investigator',
      dto.decision === 'verified' ? 'investigation_verified' : 'investigation_flagged',
      dto.comments,
    );
    return this.detail(user, app.id);
  }

  recommend(user: AuthenticatedUser, appId: string, dto: RecommendDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).recommend) {
      throw new ForbiddenException('Only a Credit Analyst can recommend at the evaluation stage.');
    }
    app.evaluation = {
      decision: dto.decision === 'recommend' ? 'recommend' : 'decline',
      comments: dto.comments,
      riskScore: dto.riskScore,
      monthlyCapacityPeso: dto.monthlyCapacityPeso,
      byUserId: user.id,
      byLabel: user.displayName,
      at: new Date(),
    };
    app.assignedAnalystId = user.id;
    app.status = 'pending_manager';
    app.updatedAt = new Date();
    this.pushAction(user, app, 'credit_analyst', 'recommended', dto.comments);
    return this.detail(user, app.id);
  }

  managerDecision(user: AuthenticatedUser, appId: string, dto: ManagerDecisionDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    const can = this.can(user, app);
    if (!can.managerDecision) {
      throw new ForbiddenException('Only the Branch Manager for this branch can decide at the manager stage.');
    }
    const amount = centavos(app.amountPeso);
    const limit = this.managerLimit(app.entityId, app.kind);
    if (dto.action === 'approve' && amount > limit) {
      throw new BadRequestException(
        `Amount ₱${peso(amount)} exceeds the Branch Manager authority of ₱${peso(limit)}. Endorse to the Senior Approver instead.`,
      );
    }
    if (dto.action === 'endorse' && amount <= limit) {
      throw new BadRequestException('Amount is within branch authority; approve it directly instead of endorsing.');
    }
    const now = new Date();
    if (dto.action === 'reject') {
      app.rejectionReason = dto.comments;
      app.managerDecision = { decision: 'decline', comments: dto.comments, byUserId: user.id, byLabel: user.displayName, at: now };
      app.status = 'rejected';
      app.updatedAt = now;
      this.pushAction(user, app, 'branch_manager', 'rejected', dto.comments, {
        level: 'manager',
        amountPeso: app.amountPeso,
        authorityLimitPeso: peso(limit),
      });
      return this.detail(user, app.id);
    }
    if (dto.action === 'return') {
      app.returnReason = dto.comments;
      app.status = 'returned';
      app.updatedAt = now;
      this.pushAction(user, app, 'branch_manager', 'returned', dto.comments, {
        level: 'manager',
        amountPeso: app.amountPeso,
        authorityLimitPeso: peso(limit),
      });
      return this.detail(user, app.id);
    }
    if (dto.action === 'endorse') {
      app.managerDecision = {
        decision: 'recommend',
        comments: dto.comments,
        byUserId: user.id,
        byLabel: user.displayName,
        at: now,
      };
      app.status = 'pending_final';
      app.updatedAt = now;
      this.pushAction(user, app, 'branch_manager', 'endorsed', dto.comments, {
        level: 'manager',
        amountPeso: app.amountPeso,
        authorityLimitPeso: peso(limit),
      });
      return this.detail(user, app.id);
    }

    app.managerDecision = {
      decision: 'recommend',
      comments: dto.comments,
      byUserId: user.id,
      byLabel: user.displayName,
      at: now,
    };
    app.status = app.kind === 'cash' ? 'pending_disbursement' : 'pending_release';
    app.updatedAt = now;
    this.pushAction(user, app, 'branch_manager', 'manager_approved', dto.comments, {
      level: 'manager',
      amountPeso: app.amountPeso,
      authorityLimitPeso: peso(limit),
    });
    return this.detail(user, app.id);
  }

  finalDecision(user: AuthenticatedUser, appId: string, dto: FinalDecisionDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).finalDecision) {
      const limit = this.finalLimit(app.entityId, app.kind);
      if (app.status === 'pending_final' && centavos(app.amountPeso) > limit) {
        throw new BadRequestException(
          `Amount ₱${app.amountPeso} exceeds the Senior Approver authority of ₱${peso(limit)}.`,
        );
      }
      throw new ForbiddenException('Only the Senior Approver can decide at the final stage, after manager endorsement.');
    }
    const now = new Date();
    if (dto.action === 'reject') {
      app.rejectionReason = dto.comments;
      app.finalDecision = { decision: 'decline', comments: dto.comments, byUserId: user.id, byLabel: user.displayName, at: now };
      app.status = 'rejected';
      app.updatedAt = now;
      this.pushAction(user, app, 'senior_approver', 'rejected', dto.comments, {
        level: 'final',
        amountPeso: app.amountPeso,
        authorityLimitPeso: peso(this.finalLimit(app.entityId, app.kind)),
      });
      return this.detail(user, app.id);
    }
    if (dto.action === 'return') {
      app.returnReason = dto.comments;
      app.status = 'returned';
      app.updatedAt = now;
      this.pushAction(user, app, 'senior_approver', 'returned', dto.comments, {
        level: 'final',
        amountPeso: app.amountPeso,
        authorityLimitPeso: peso(this.finalLimit(app.entityId, app.kind)),
      });
      return this.detail(user, app.id);
    }
    app.finalDecision = {
      decision: 'recommend',
      comments: dto.comments,
      byUserId: user.id,
      byLabel: user.displayName,
      at: now,
    };
    app.status = app.kind === 'cash' ? 'pending_disbursement' : 'pending_release';
    app.updatedAt = now;
    this.pushAction(user, app, 'senior_approver', 'final_approved', dto.comments, {
      level: 'final',
      amountPeso: app.amountPeso,
      authorityLimitPeso: peso(this.finalLimit(app.entityId, app.kind)),
    });
    return this.detail(user, app.id);
  }

  confirmDownPayment(user: AuthenticatedUser, appId: string, dto: DownPaymentDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).downPayment) {
      throw new ForbiddenException('Down payment can only be recorded by the Cashier after approval, before release.');
    }
    if (!this.hasApproval(app)) throw new BadRequestException('Release requires completed approval.');
    const required = this.requiredDownPayment(app);
    const received = centavos(dto.amountPeso);
    if (received < required - 1) {
      throw new BadRequestException(`Down payment of ₱${peso(required)} is required; received ₱${peso(received)}.`);
    }
    const now = new Date();
    app.downPaymentConfirmedAt = now;
    app.downPaymentReference = dto.reference;
    app.updatedAt = now;
    app.payments.push({
      id: this.store.nextId('wpay'),
      applicationId: app.id,
      kind: 'down_payment',
      amountPeso: peso(received),
      reference: dto.reference,
      receiptNo: `OR-DEMO-DP-${String(app.payments.length + 1).padStart(3, '0')}`,
      method: dto.method,
      status: 'posted',
      recordedByUserId: user.id,
      recordedByLabel: user.displayName,
      paidAt: now,
    });
    this.pushAction(user, app, 'cashier', 'down_payment_confirmed', `Down payment confirmed via ${dto.method} (${dto.reference}).`);
    return this.detail(user, app.id);
  }

  release(user: AuthenticatedUser, appId: string, dto: ReleaseDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).release) {
      if (app.kind !== 'item') throw new BadRequestException('Only appliance/gadget applications are released.');
      if (!this.hasApproval(app)) throw new BadRequestException('Release requires completed approval.');
      if (!app.downPaymentConfirmedAt) throw new BadRequestException('Release requires a confirmed down payment.');
      throw new ForbiddenException('Only the Cashier can release a unit.');
    }
    app.releasedAt = new Date();
    app.status = 'released';
    app.firstDueDate = addMonths(app.releasedAt, 1);
    app.updatedAt = app.releasedAt;
    this.pushAction(
      user,
      app,
      'cashier',
      'released',
      dto.notes ?? `Unit released${dto.receivedBy ? ` to ${dto.receivedBy}` : ''}.`,
    );
    return this.detail(user, app.id);
  }

  disburse(user: AuthenticatedUser, appId: string, dto: DisburseDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).disburse) {
      if (app.kind !== 'cash') throw new BadRequestException('Only cash loans are disbursed.');
      if (!this.hasApproval(app)) throw new BadRequestException('Disbursement requires completed approval.');
      throw new ForbiddenException('Only the Cashier can disburse a cash loan.');
    }
    app.disbursedAt = new Date();
    app.disbursementMethod = dto.method;
    app.disbursementDestination = dto.destination;
    app.status = 'active';
    app.firstDueDate = addMonths(app.disbursedAt, 1);
    app.updatedAt = app.disbursedAt;
    this.pushAction(user, app, 'cashier', 'disbursed', `Disbursed via ${dto.method} to ${dto.destination}.`);
    return this.detail(user, app.id);
  }

  recordPayment(user: AuthenticatedUser, appId: string, dto: RecordPaymentDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!this.can(user, app).recordPayment) {
      throw new ForbiddenException('Only the Cashier or Collection Officer can record payments for active or released accounts.');
    }
    if (dto.kind === 'down_payment' && app.kind !== 'item') {
      throw new BadRequestException('Down payments apply to appliance/gadget financing only.');
    }
    if (app.payments.some((payment) => payment.reference === dto.reference && payment.status !== 'reversed')) {
      throw new BadRequestException(`Duplicate payment reference ${dto.reference}: this payment was already posted.`);
    }
    const now = new Date();
    const receiptNo = `OR-DEMO-${String(this.store.workflowApplications.reduce((n, row) => n + row.payments.length, 0) + 1).padStart(4, '0')}`;
    const payment: WorkflowPaymentRecord = {
      id: this.store.nextId('wpay'),
      applicationId: app.id,
      kind: dto.kind,
      amountPeso: dto.amountPeso.toFixed(2),
      reference: dto.reference,
      receiptNo,
      method: dto.method,
      status: 'posted',
      recordedByUserId: user.id,
      recordedByLabel: user.displayName,
      paidAt: now,
    };
    app.payments.push(payment);
    app.updatedAt = now;
    const paid = this.paidToDate(app);
    if (app.kind === 'cash' && paid >= centavos(app.amountPeso)) app.status = 'paid';
    if (app.kind === 'item' && paid >= this.totalPayable(app)) app.status = 'paid';
    if (app.collectionStatus === 'promise_to_pay' || app.collectionStatus === 'overdue') app.collectionStatus = undefined;
    this.pushAction(user, app, user.roles[0] ?? 'cashier', 'payment_recorded', `Payment ${receiptNo} (${dto.reference}) received via ${dto.method}.`);
    return this.detail(user, app.id);
  }

  reversePayment(user: AuthenticatedUser, appId: string, paymentId: string, dto: ReversePaymentDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    const payment = app.payments.find((row) => row.id === paymentId);
    if (!payment) throw new NotFoundException('Payment not found.');
    if (payment.status === 'reversed') throw new BadRequestException('Payment is already reversed.');
    const allowedRoles = ['senior_approver', 'sys_admin', 'super_admin', 'cashier'];
    if (!user.roles.some((role) => allowedRoles.includes(role))) {
      throw new ForbiddenException('Only an authorized approver or cashier can reverse a payment.');
    }
    if (payment.recordedByUserId === user.id && !this.isAdmin(user)) {
      throw new ForbiddenException('Separation of duties: you cannot reverse a payment you posted yourself.');
    }
    payment.status = 'reversed';
    payment.reversedAt = new Date();
    payment.reversedByLabel = user.displayName;
    payment.reversalReason = dto.reason;
    if (app.status === 'paid') app.status = app.kind === 'cash' ? 'active' : 'released';
    app.updatedAt = new Date();
    this.pushAction(
      user,
      app,
      user.roles[0] ?? 'cashier',
      'payment_reversed',
      `Payment ${payment.receiptNo ?? payment.reference} reversed: ${dto.reason}`,
      { amountPeso: payment.amountPeso },
    );
    return this.detail(user, app.id);
  }

  logCollectionActivity(user: AuthenticatedUser, appId: string, dto: CollectionActivityDto) {
    const app = this.find(appId);
    this.assertVisible(user, app);
    if (!['active', 'overdue', 'released'].includes(app.status)) {
      throw new BadRequestException('Collection follow-up applies to active, released or overdue accounts only.');
    }
    const activity: WorkflowCollectionActivityRecord = {
      id: this.store.nextId('colact'),
      applicationId: app.id,
      entityId: app.entityId,
      channel: dto.channel,
      outcome: dto.outcome,
      promiseDate: dto.promiseDate ? new Date(`${dto.promiseDate}T00:00:00`) : undefined,
      promiseAmountPeso: dto.promiseAmountPeso,
      escalated: dto.escalate ?? false,
      actorUserId: user.id,
      actorLabel: user.displayName,
      createdAt: new Date(),
    };
    this.store.workflowCollectionActivities.push(activity);
    if (!app.assignedCollectorId) app.assignedCollectorId = user.id;
    app.collectionStatus = dto.escalate ? 'escalated' : dto.promiseDate ? 'promise_to_pay' : 'for_follow_up';
    if (activity.promiseDate) app.promiseToPayDate = activity.promiseDate;
    if (dto.promiseAmountPeso) app.promiseAmountPeso = dto.promiseAmountPeso;
    app.updatedAt = new Date();
    this.pushAction(
      user,
      app,
      'collection_officer',
      dto.escalate ? 'collection_escalated' : 'collection_logged',
      dto.outcome,
    );
    return this.detail(user, app.id);
  }

  private pickUserForRole(roleCode: string): string | undefined {
    const assignment = this.store.userEntityRoles.find((row) => {
      const role = this.store.roles.find((item) => item.id === row.roleId);
      return role?.code === roleCode && row.status !== 'inactive';
    });
    return assignment?.userId;
  }

  pending(user: AuthenticatedUser) {
    const visible = this.store.workflowApplications.filter((app) => this.visible(user, app));
    const queues: Array<{ key: string; label: string; items: ReturnType<WorkflowService['summary']>[] }> = [];
    const add = (key: string, label: string, rows: WorkflowApplicationRecord[]) => {
      if (rows.length) queues.push({ key, label, items: rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).map((app) => this.summary(app)) });
    };
    if (user.roles.includes('credit_investigator')) {
      add('investigation', 'Pending investigation', visible.filter((app) => app.status === 'pending_investigation'));
    }
    if (user.roles.includes('credit_analyst')) {
      add('evaluation', 'Pending evaluation', visible.filter((app) => app.status === 'pending_evaluation'));
    }
    if (user.roles.includes('branch_manager')) {
      add(
        'manager',
        'Pending manager decision',
        visible.filter((app) => app.status === 'pending_manager' && (!this.branchOf(user) || app.branchId === this.branchOf(user))),
      );
    }
    if (user.roles.includes('senior_approver')) {
      add('final', 'Pending final approval', visible.filter((app) => app.status === 'pending_final'));
    }
    if (user.roles.includes('cashier')) {
      add('release', 'For release / disbursement', visible.filter((app) => ['pending_release', 'pending_disbursement'].includes(app.status)));
    }
    if (user.roles.includes('loan_officer')) {
      add('corrections', 'Drafts & returned', visible.filter((app) => ['draft', 'returned'].includes(app.status)));
    }
    if (user.roles.includes('collection_officer')) {
      add('overdue', 'Overdue accounts', visible.filter((app) => app.status === 'overdue'));
    }
    return queues;
  }

  overview(user: AuthenticatedUser) {
    const visible = this.store.workflowApplications.filter((app) => this.visible(user, app));
    const queues = this.pending(user);
    const active = visible.filter((app) => ['active', 'overdue', 'released'].includes(app.status));
    const overdue = visible.filter((app) => app.status === 'overdue');
    const pendingCount = queues.reduce((sum, queue) => sum + queue.items.length, 0);
    const portfolio = active.reduce((sum, app) => sum + centavos(app.amountPeso), 0);
    return {
      user: {
        id: user.id,
        displayName: user.displayName,
        roles: user.roles,
        roleLabel: user.roles.map((role) => role.split('_').map((word) => word[0]?.toUpperCase() + word.slice(1)).join(' ')).join(', '),
        branchId: this.branchOf(user) ?? '—',
      },
      summary: {
        pendingForMe: pendingCount,
        visibleApplications: visible.length,
        activeAccounts: active.length,
        overdueAccounts: overdue.length,
        portfolioPeso: peso(portfolio),
      },
      queues,
      recent: visible
        .slice()
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, 8)
        .map((app) => this.summary(app)),
    };
  }

  config(): WorkflowConfigRecord {
    return this.store.workflowConfig;
  }

  applicationsByBorrower(name: string) {
    const q = name.trim().toLowerCase();
    return this.store.workflowApplications
      .filter((app) => app.borrowerName.toLowerCase().includes(q))
      .map((app) => this.summary(app));
  }
}
