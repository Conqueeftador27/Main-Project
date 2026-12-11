import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { StoreService, WorkflowApplicationRecord } from '../store/store.service';
import { WorkflowService } from '../workflow/workflow.service';

const MONTH_MS = 30 * 86_400_000;
const PENDING_STATUSES = [
  'draft', 'submitted', 'pending_investigation', 'pending_evaluation', 'recommended',
  'pending_manager', 'pending_final', 'pending_release', 'pending_disbursement',
];
const APPROVED_STATUSES = ['approved', 'pending_release', 'pending_disbursement', 'active', 'released', 'paid', 'overdue'];

function centavos(value: string | number): number {
  return Math.round(Number(value) * 100);
}
function peso(value: number): string {
  return (Math.round(value) / 100).toFixed(2);
}
function monthLabel(date: Date): string {
  return date.toLocaleDateString('en-PH', { month: 'short', year: '2-digit' });
}
function dayLabel(value?: Date): string {
  return value ? value.toISOString().slice(0, 10) : '—';
}

export interface ReportFilters {
  entityId?: string;
  from?: string;
  to?: string;
  status?: string;
  q?: string;
}

@Injectable()
export class DemoService {
  constructor(
    private readonly store: StoreService,
    private readonly workflow: WorkflowService,
    private readonly audit: AuditService,
  ) {}

  private scopedEntities(user: AuthenticatedUser, entityId?: string): string[] {
    if (entityId && !user.entityIds.includes(entityId)) {
      throw new ForbiddenException('User is not assigned to this entity.');
    }
    return entityId ? [entityId] : user.entityIds;
  }

  private range(filters: ReportFilters) {
    const from = filters.from ? new Date(`${filters.from}T00:00:00`) : undefined;
    const to = filters.to ? new Date(`${filters.to}T23:59:59`) : undefined;
    return (value: Date) => (!from || value >= from) && (!to || value <= to);
  }

  private visibleApps(user: AuthenticatedUser, entityIds: string[]): WorkflowApplicationRecord[] {
    const list = this.workflow.list(user) as unknown as Array<WorkflowApplicationRecord & { balancePeso: string; paidToDatePeso: string; collectionStatus: string; nextDueDate?: string }>;
    return list.filter((app) => entityIds.includes(app.entityId)) as unknown as WorkflowApplicationRecord[];
  }

  private enrichedApps(user: AuthenticatedUser, entityIds: string[]) {
    return (this.workflow.list(user) as Array<Record<string, unknown> & { entityId: string; balancePeso: string }>).filter(
      (app) => entityIds.includes(app.entityId),
    );
  }

  /** Management dashboard: KPI cards, chart series, recent activity and pending tasks. */
  dashboard(user: AuthenticatedUser, filters: ReportFilters) {
    const entityIds = this.scopedEntities(user, filters.entityId);
    const inRange = this.range(filters);
    const apps = this.enrichedApps(user, entityIds).filter((app) => inRange(new Date(app.createdAt as string)));
    const allApps = this.enrichedApps(user, entityIds);
    const appById = new Map(allApps.map((app) => [app.id as string, app]));

    const postedPayments = allApps.flatMap((app) =>
      ((app.payments as Array<{ amountPeso: string; status?: string; paidAt: string; kind: string }>) ?? []).filter(
        (payment) => payment.status !== 'reversed',
      ).map((payment) => ({ ...payment, entityId: app.entityId as string, reference: app.reference as string, borrowerName: app.borrowerName as string })),
    ).filter((payment) => inRange(new Date(payment.paidAt)));

    const borrowers = this.store.persons.filter((person) =>
      this.store.accounts.some((account) => account.personId === person.id && account.type === 'borrower' && entityIds.includes(account.entityId)),
    );
    const active = allApps.filter((app) => ['active', 'overdue', 'released'].includes(app.status as string));
    const overdue = active.filter((app) => app.status === 'overdue' || app.collectionStatus === 'overdue');
    const portfolio = active.reduce((sum, app) => sum + centavos(app.balancePeso), 0);
    const disbursed = allApps.filter((app) => app.disbursedAt).reduce((sum, app) => sum + centavos(app.amountPeso as string), 0);
    const collections = postedPayments.reduce((sum, payment) => sum + centavos(payment.amountPeso), 0);
    const queues = this.workflow.pending(user);
    const pendingApprovals = queues.reduce((sum, queue) => sum + queue.items.length, 0);

    const last6 = Array.from({ length: 6 }, (_, index) => new Date(Date.now() - (5 - index) * MONTH_MS));
    const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
    const monthlyApplications = last6.map((month) => ({
      label: monthLabel(month),
      value: allApps.filter((app) => monthKey(new Date(app.createdAt as string)) === monthKey(month)).length,
    }));
    const monthlyCollections = last6.map((month) => ({
      label: monthLabel(month),
      value: peso(postedPayments.filter((payment) => monthKey(new Date(payment.paidAt)) === monthKey(month)).reduce((sum, payment) => sum + centavos(payment.amountPeso), 0)),
    }));
    const byProduct = new Map<string, number>();
    for (const app of active) byProduct.set(app.productName as string, (byProduct.get(app.productName as string) ?? 0) + centavos(app.balancePeso));
    const statusDistribution = new Map<string, number>();
    for (const app of allApps) {
      const label = (app.statusLabel as string) ?? (app.status as string);
      statusDistribution.set(label, (statusDistribution.get(label) ?? 0) + 1);
    }

    const recent = this.store.workflowActions
      .filter((action) => appById.has(action.applicationId))
      .slice()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 10)
      .map((action) => ({
        id: action.id,
        at: action.createdAt,
        actor: action.actorLabel,
        action: action.action,
        reference: appById.get(action.applicationId)?.reference ?? action.applicationId,
        comments: action.comments,
      }));

    return {
      generatedAt: new Date(),
      sample: true,
      filters: { entityId: filters.entityId ?? null, from: filters.from ?? null, to: filters.to ?? null },
      entities: this.store.organizations.filter((org) => entityIds.includes(org.id)).map((org) => ({ id: org.id, name: org.legalName })),
      kpis: {
        totalBorrowers: borrowers.length,
        totalApplications: apps.length,
        pendingApplications: apps.filter((app) => PENDING_STATUSES.includes(app.status as string)).length,
        approvedApplications: apps.filter((app) => APPROVED_STATUSES.includes(app.status as string)).length,
        activeLoans: active.length,
        totalLoanPortfolioPeso: peso(portfolio),
        totalDisbursedPeso: peso(disbursed),
        totalCollectionsPeso: peso(collections),
        overdueAccounts: overdue.length,
        pendingApprovals,
      },
      charts: {
        monthlyApplications,
        monthlyCollections,
        portfolioByProduct: [...byProduct.entries()].map(([label, value]) => ({ label, value: peso(value) })),
        cashVsInstallment: [
          { label: 'Cash loans', value: allApps.filter((app) => app.kind === 'cash').length },
          { label: 'Installment financing', value: allApps.filter((app) => app.kind === 'item').length },
        ],
        statusDistribution: [...statusDistribution.entries()].map(([label, value]) => ({ label, value })),
        overdueVsCurrent: [
          { label: 'Overdue', value: overdue.length },
          { label: 'Current', value: Math.max(active.length - overdue.length, 0) },
        ],
      },
      pendingTasks: queues.map((queue) => ({ key: queue.key, label: queue.label, count: queue.items.length })),
      recent,
    };
  }

  // ---- Borrowers ----
  borrowers(user: AuthenticatedUser, entityId?: string) {
    const entityIds = this.scopedEntities(user, entityId);
    return this.store.persons
      .map((person) => {
        const accounts = this.store.accounts.filter((account) => account.personId === person.id && entityIds.includes(account.entityId));
        if (!accounts.some((account) => account.type === 'borrower')) return null;
        const apps = this.store.workflowApplications.filter((app) => app.borrowerPersonId === person.id && entityIds.includes(app.entityId));
        return {
          id: person.id,
          name: person.legalName,
          mobile: person.mobile ?? '',
          email: person.email ?? '',
          entities: [...new Set(accounts.map((account) => account.entityId))],
          applications: apps.length,
          activeLoans: apps.filter((app) => ['active', 'overdue', 'released'].includes(app.status)).length,
          kycDocuments: this.store.kycDocuments.filter((doc) => doc.personId === person.id).length,
          createdAt: person.createdAt,
          sample: true,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  createBorrower(user: AuthenticatedUser, input: { name: string; mobile?: string; email?: string; entityId: string }) {
    this.scopedEntities(user, input.entityId);
    if (this.store.persons.some((person) => person.legalName.toLowerCase() === input.name.trim().toLowerCase() && this.store.accounts.some((account) => account.personId === person.id && account.entityId === input.entityId))) {
      throw new BadRequestException('A borrower with this name already exists for the entity.');
    }
    const now = new Date();
    const person = {
      id: this.store.nextId('person'),
      legalName: input.name.trim(),
      mobile: input.mobile,
      email: input.email,
      createdAt: now,
    };
    this.store.persons.push(person);
    this.store.accounts.push({ id: this.store.nextId('acc'), entityId: input.entityId, personId: person.id, type: 'borrower', status: 'active', createdAt: now });
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: input.entityId,
      action: 'borrower.created',
      recordType: 'person',
      recordId: person.id,
      metadata: { name: person.legalName, sample: true },
    });
    return person;
  }

  // ---- KYC ----
  kycDocuments(user: AuthenticatedUser, entityId?: string) {
    const entityIds = this.scopedEntities(user, entityId);
    const personName = new Map(this.store.persons.map((person) => [person.id, person.legalName]));
    const userName = new Map(this.store.users.map((row) => [row.id, row.displayName]));
    return this.store.kycDocuments
      .filter((doc) => entityIds.includes(doc.entityId))
      .map((doc) => ({
        id: doc.id,
        borrowerPersonId: doc.personId,
        borrowerName: personName.get(doc.personId) ?? doc.personId,
        entityId: doc.entityId,
        docType: doc.docType,
        fileName: doc.fileName,
        contentType: doc.contentType,
        sizeBytes: doc.sizeBytes,
        status: doc.status,
        remarks: doc.remarks ?? doc.rejectionReason,
        rejectionReason: doc.rejectionReason,
        reviewedBy: doc.reviewedByUserId ? userName.get(doc.reviewedByUserId) ?? doc.reviewedByUserId : null,
        reviewedAt: doc.reviewedAt,
        expiresAt: doc.expiresAt,
        submittedAt: doc.createdAt,
      }))
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
  }

  kycResubmit(user: AuthenticatedUser, docId: string) {
    const doc = this.store.kycDocuments.find((row) => row.id === docId);
    if (!doc) throw new NotFoundException('Document not found.');
    if (!user.entityIds.includes(doc.entityId)) throw new ForbiddenException('User is not assigned to this entity.');
    if (doc.status !== 'rejected') throw new BadRequestException('Only a rejected document can be resubmitted.');
    doc.status = 'pending';
    doc.rejectionReason = undefined;
    doc.remarks = `Replacement document submitted by ${user.displayName}.`;
    doc.reviewedByUserId = undefined;
    doc.reviewedAt = undefined;
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: doc.entityId, action: 'identity.document_resubmitted', recordType: 'kyc_document', recordId: doc.id, metadata: { docType: doc.docType } });
    return { id: doc.id, status: doc.status };
  }

  // ---- Loans ----
  loans(user: AuthenticatedUser, entityId?: string) {
    const entityIds = this.scopedEntities(user, entityId);
    return this.workflow
      .list(user)
      .filter((app) => entityIds.includes(app.entityId) && ['pending_release', 'pending_disbursement', 'approved', 'active', 'released', 'paid', 'overdue'].includes(app.status))
      .map((app) => {
        const detail = this.workflow.detail(user, app.id);
        return {
          ...app,
          schedule: detail.schedule,
          documents: detail.documents.length,
          collectedPeso: app.paidToDatePeso,
          outstandingPeso: app.balancePeso,
        };
      });
  }

  // ---- Payments ----
  payments(user: AuthenticatedUser, entityId?: string) {
    const entityIds = this.scopedEntities(user, entityId);
    return this.enrichedApps(user, entityIds)
      .flatMap((app) =>
        ((app.payments as Array<Record<string, unknown>>) ?? []).map((payment) => ({
          id: payment.id as string,
          applicationId: app.id as string,
          reference: app.reference as string,
          borrowerName: app.borrowerName as string,
          receiptNo: (payment.receiptNo as string) ?? '—',
          paymentReference: payment.reference as string,
          kind: payment.kind as string,
          amountPeso: payment.amountPeso as string,
          method: payment.method as string,
          status: (payment.status as string) ?? 'posted',
          recordedBy: payment.recordedByLabel as string,
          paidAt: payment.paidAt as string,
          reversedBy: (payment.reversedByLabel as string) ?? null,
          reversalReason: (payment.reversalReason as string) ?? null,
        })),
      )
      .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
  }

  // ---- Reports ----
  reportCatalog() {
    return [
      { key: 'loan-application-summary', title: 'Loan Application Summary', group: 'Loan reports' },
      { key: 'approved-loans', title: 'Approved Loan Report', group: 'Loan reports' },
      { key: 'rejected-loans', title: 'Rejected Loan Report', group: 'Loan reports' },
      { key: 'active-portfolio', title: 'Active Loan Portfolio', group: 'Loan reports' },
      { key: 'outstanding-balances', title: 'Outstanding Loan Balances', group: 'Loan reports' },
      { key: 'loan-maturity', title: 'Loan Maturity Report', group: 'Loan reports' },
      { key: 'disbursement-summary', title: 'Disbursement Summary', group: 'Financial reports' },
      { key: 'payment-summary', title: 'Payment Collection Summary', group: 'Financial reports' },
      { key: 'daily-transactions', title: 'Daily Transaction Report', group: 'Financial reports' },
      { key: 'monthly-collections', title: 'Monthly Collection Report', group: 'Financial reports' },
      { key: 'overdue-accounts', title: 'Overdue Account Report', group: 'Financial reports' },
      { key: 'borrower-summary', title: 'Borrower Summary', group: 'Operational reports' },
      { key: 'employee-productivity', title: 'Employee Productivity', group: 'Operational reports' },
      { key: 'branch-performance', title: 'Branch Performance', group: 'Operational reports' },
      { key: 'approval-processing-time', title: 'Approval Processing Time', group: 'Operational reports' },
      { key: 'complaint-summary', title: 'Complaint Summary', group: 'Operational reports' },
      { key: 'kyc-summary', title: 'KYC Verification Summary', group: 'Operational reports' },
      { key: 'user-activity', title: 'User Activity Report', group: 'Audit and compliance' },
      { key: 'approval-history', title: 'Approval History', group: 'Audit and compliance' },
      { key: 'access-control-changes', title: 'Access Control Changes', group: 'Audit and compliance' },
      { key: 'privacy-summary', title: 'Privacy Request Summary', group: 'Audit and compliance' },
    ];
  }

  report(user: AuthenticatedUser, key: string, filters: ReportFilters) {
    const meta = this.reportCatalog().find((row) => row.key === key);
    if (!meta) throw new NotFoundException('Report not found.');
    const entityIds = this.scopedEntities(user, filters.entityId);
    const inRange = this.range(filters);
    const q = (filters.q ?? '').trim().toLowerCase();
    const match = (...values: Array<string | undefined>) => !q || values.some((value) => (value ?? '').toLowerCase().includes(q));
    const apps = this.enrichedApps(user, entityIds).filter((app) => inRange(new Date(app.createdAt as string)));
    const statusApps = filters.status ? apps.filter((app) => app.status === filters.status) : apps;
    const appRow = (app: Record<string, unknown>) => ({
      reference: app.reference as string,
      borrower: app.borrowerName as string,
      product: app.productName as string,
      kind: app.kind === 'cash' ? 'Cash loan' : 'Installment',
      amount: app.amountPeso as string,
      term: `${app.months} mo`,
      status: app.statusLabel as string,
      balance: app.balancePeso as string,
      nextDue: app.nextDueDate ? dayLabel(new Date(app.nextDueDate as string)) : '—',
      submitted: dayLabel(new Date(app.createdAt as string)),
    });
    const payments = this.payments(user, filters.entityId).filter((payment) => inRange(new Date(payment.paidAt)));
    const paymentRow = (payment: (typeof payments)[number]) => ({
      receipt: payment.receiptNo,
      reference: payment.paymentReference,
      application: payment.reference,
      borrower: payment.borrowerName,
      amount: payment.amountPeso,
      method: payment.method,
      status: payment.status,
      recordedBy: payment.recordedBy,
      paidAt: dayLabel(new Date(payment.paidAt)),
    });

    let columns: Array<{ key: string; label: string }> = [];
    let rows: Array<Record<string, string | number>> = [];
    const set = (cols: typeof columns, data: typeof rows) => { columns = cols; rows = data; };

    switch (key) {
      case 'loan-application-summary':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'product', label: 'Product' }, { key: 'kind', label: 'Type' }, { key: 'amount', label: 'Amount' }, { key: 'term', label: 'Term' }, { key: 'status', label: 'Status' }, { key: 'submitted', label: 'Submitted' }],
          statusApps.filter((app) => match(app.reference as string, app.borrowerName as string, app.productName as string)).map(appRow));
        break;
      case 'approved-loans':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }, { key: 'balance', label: 'Balance' }],
          apps.filter((app) => APPROVED_STATUSES.includes(app.status as string) && match(app.reference as string, app.borrowerName as string)).map(appRow));
        break;
      case 'rejected-loans':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }],
          apps.filter((app) => app.status === 'rejected' && match(app.reference as string, app.borrowerName as string)).map(appRow));
        break;
      case 'active-portfolio':
      case 'outstanding-balances':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'product', label: 'Product' }, { key: 'balance', label: 'Balance' }, { key: 'nextDue', label: 'Next due' }, { key: 'status', label: 'Status' }],
          apps.filter((app) => ['active', 'overdue', 'released'].includes(app.status as string) && match(app.reference as string, app.borrowerName as string)).map(appRow));
        break;
      case 'loan-maturity':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'term', label: 'Term' }, { key: 'maturity', label: 'Maturity' }, { key: 'balance', label: 'Balance' }],
          apps.filter((app) => ['active', 'overdue', 'released'].includes(app.status as string)).map((app) => {
            const start = app.firstDueDate ? new Date(app.firstDueDate as string) : new Date(app.createdAt as string);
            return { ...appRow(app), maturity: dayLabel(new Date(start.getTime() + ((app.months as number) - 1) * MONTH_MS)) };
          }));
        break;
      case 'disbursement-summary':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'amount', label: 'Disbursed' }, { key: 'method', label: 'Method' }, { key: 'destination', label: 'Destination' }],
          apps.filter((app) => app.disbursedAt).map((app) => ({ reference: app.reference as string, borrower: app.borrowerName as string, amount: app.amountPeso as string, method: (app.disbursementMethod as string) ?? '—', destination: (app.disbursementDestination as string) ?? '—' })));
        break;
      case 'payment-summary':
        set([{ key: 'receipt', label: 'Receipt' }, { key: 'reference', label: 'Payment ref' }, { key: 'application', label: 'Application' }, { key: 'borrower', label: 'Borrower' }, { key: 'amount', label: 'Amount' }, { key: 'method', label: 'Method' }, { key: 'status', label: 'Status' }, { key: 'paidAt', label: 'Paid' }],
          payments.filter((payment) => match(payment.reference, payment.borrowerName, payment.receiptNo)).map(paymentRow));
        break;
      case 'daily-transactions': {
        const day = filters.from ?? new Date().toISOString().slice(0, 10);
        const isDay = (value: Date | string) => new Date(value).toISOString().slice(0, 10) === day;
        set([{ key: 'type', label: 'Type' }, { key: 'reference', label: 'Reference' }, { key: 'details', label: 'Details' }, { key: 'amount', label: 'Amount' }], [
          ...payments.filter((payment) => isDay(payment.paidAt)).map((payment) => ({ type: 'Payment', reference: payment.receiptNo, details: `${payment.borrowerName} · ${payment.method}`, amount: payment.amountPeso })),
          ...apps.filter((app) => app.disbursedAt && isDay(app.disbursedAt as string)).map((app) => ({ type: 'Disbursement', reference: app.reference as string, details: `${app.borrowerName} · ${(app.disbursementMethod as string) ?? 'cash'}`, amount: app.amountPeso as string })),
          ...this.store.workflowCollectionActivities.filter((row) => entityIds.includes(row.entityId) && isDay(row.createdAt)).map((row) => ({ type: 'Collection activity', reference: row.applicationId, details: `${row.channel} · ${row.outcome}`, amount: row.promiseAmountPeso ?? '0.00' })),
        ]);
        break;
      }
      case 'monthly-collections': {
        const grouped = new Map<string, number>();
        for (const payment of payments.filter((row) => row.status !== 'reversed')) {
          const label = new Date(payment.paidAt).toLocaleDateString('en-PH', { month: 'short', year: '2-digit' });
          grouped.set(label, (grouped.get(label) ?? 0) + centavos(payment.amountPeso));
        }
        set([{ key: 'month', label: 'Month' }, { key: 'count', label: 'Payments' }, { key: 'total', label: 'Total collected' }],
          [...grouped.entries()].map(([month, total]) => ({ month, count: payments.filter((row) => row.status !== 'reversed' && new Date(row.paidAt).toLocaleDateString('en-PH', { month: 'short', year: '2-digit' }) === month).length, total: peso(total) })));
        break;
      }
      case 'overdue-accounts':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'balance', label: 'Balance' }, { key: 'nextDue', label: 'Next due' }, { key: 'status', label: 'Status' }],
          apps.filter((app) => app.status === 'overdue' || app.collectionStatus === 'overdue').map(appRow));
        break;
      case 'borrower-summary':
        set([{ key: 'name', label: 'Borrower' }, { key: 'mobile', label: 'Mobile' }, { key: 'applications', label: 'Applications' }, { key: 'activeLoans', label: 'Active loans' }, { key: 'kycDocuments', label: 'KYC documents' }],
          this.borrowers(user, filters.entityId).filter((row) => match(row.name, row.mobile)).map((row) => ({ name: row.name, mobile: row.mobile, applications: row.applications, activeLoans: row.activeLoans, kycDocuments: row.kycDocuments })));
        break;
      case 'employee-productivity': {
        const grouped = new Map<string, { actions: number; approvals: number; actorRole: string }>();
        for (const action of this.store.workflowActions.filter((row) => entityIds.includes(row.entityId))) {
          const entry = grouped.get(action.actorLabel) ?? { actions: 0, approvals: 0, actorRole: action.actorRole ?? '—' };
          entry.actions += 1;
          if (['manager_approved', 'final_approved', 'rejected'].includes(action.action)) entry.approvals += 1;
          grouped.set(action.actorLabel, entry);
        }
        set([{ key: 'employee', label: 'Employee' }, { key: 'role', label: 'Role' }, { key: 'actions', label: 'Workflow actions' }, { key: 'approvals', label: 'Decisions' }],
          [...grouped.entries()].map(([employee, entry]) => ({ employee, role: entry.actorRole, actions: entry.actions, approvals: entry.approvals })));
        break;
      }
      case 'branch-performance': {
        const grouped = new Map<string, { count: number; amount: number; balance: number }>();
        for (const app of apps) {
          const entry = grouped.get(app.branchId as string) ?? { count: 0, amount: 0, balance: 0 };
          entry.count += 1;
          entry.amount += centavos(app.amountPeso as string);
          entry.balance += centavos(app.balancePeso as string);
          grouped.set(app.branchId as string, entry);
        }
        set([{ key: 'branch', label: 'Branch' }, { key: 'applications', label: 'Applications' }, { key: 'amount', label: 'Total amount' }, { key: 'balance', label: 'Outstanding' }],
          [...grouped.entries()].map(([branch, entry]) => ({ branch, applications: entry.count, amount: peso(entry.amount), balance: peso(entry.balance) })));
        break;
      }
      case 'approval-processing-time':
        set([{ key: 'reference', label: 'Reference' }, { key: 'borrower', label: 'Borrower' }, { key: 'stage', label: 'Last stage' }, { key: 'days', label: 'Days in process' }, { key: 'status', label: 'Status' }],
          apps.filter((app) => app.managerDecision || app.finalDecision).map((app) => {
            const decision = (app.finalDecision ?? app.managerDecision) as { at: string; byLabel: string };
            return {
              reference: app.reference as string,
              borrower: app.borrowerName as string,
              stage: `${decision.byLabel}${app.finalDecision ? ' (final)' : ' (manager)'}`,
              days: ((new Date(decision.at).getTime() - new Date(app.createdAt as string).getTime()) / 86_400_000).toFixed(1),
              status: app.statusLabel as string,
            };
          }));
        break;
      case 'complaint-summary':
        set([{ key: 'category', label: 'Category' }, { key: 'status', label: 'Status' }, { key: 'entity', label: 'Entity' }, { key: 'received', label: 'Received' }, { key: 'resolution', label: 'Resolution' }],
          this.store.complaints.filter((row) => entityIds.includes(row.entityId) && match(row.category, row.message)).map((row) => ({ category: row.category, status: row.status, entity: row.entityId, received: dayLabel(row.receivedAt), resolution: row.resolutionNote ?? '—' })));
        break;
      case 'kyc-summary':
        set([{ key: 'borrower', label: 'Borrower' }, { key: 'docType', label: 'Document' }, { key: 'status', label: 'Status' }, { key: 'reviewedBy', label: 'Reviewed by' }, { key: 'submittedAt', label: 'Submitted' }],
          this.kycDocuments(user, filters.entityId).filter((row) => match(row.borrowerName, row.docType, row.fileName)).map((row) => ({ borrower: row.borrowerName, docType: `${row.docType} · ${row.fileName}`, status: row.status, reviewedBy: row.reviewedBy ?? '—', submittedAt: dayLabel(row.submittedAt) })));
        break;
      case 'user-activity':
        set([{ key: 'actor', label: 'Actor' }, { key: 'action', label: 'Action' }, { key: 'record', label: 'Record' }, { key: 'ip', label: 'IP' }, { key: 'at', label: 'When' }],
          this.store.auditLogs.filter((row) => (!row.entityId || entityIds.includes(row.entityId)) && inRange(row.createdAt) && match(row.actorLabel, row.action, row.recordType)).slice(0, 200).map((row) => ({ actor: row.actorLabel, action: row.action, record: `${row.recordType}${row.recordId ? ` · ${row.recordId}` : ''}`, ip: row.ipAddress ?? '—', at: row.createdAt.toISOString() })));
        break;
      case 'approval-history':
        set([{ key: 'app', label: 'Application' }, { key: 'stage', label: 'Stage' }, { key: 'action', label: 'Action' }, { key: 'actor', label: 'Actor' }, { key: 'level', label: 'Authority' }, { key: 'limit', label: 'Limit' }, { key: 'at', label: 'When' }],
          this.store.workflowActions.filter((row) => entityIds.includes(row.entityId) && inRange(row.createdAt) && ['manager_approved', 'final_approved', 'endorsed', 'rejected', 'returned'].includes(row.action)).map((row) => ({ app: row.applicationId, stage: row.stage, action: row.action, actor: row.actorLabel, level: row.level ?? '—', limit: row.authorityLimitPeso ?? '—', at: row.createdAt.toISOString() })));
        break;
      case 'access-control-changes':
        set([{ key: 'actor', label: 'Actor' }, { key: 'action', label: 'Change' }, { key: 'record', label: 'Record' }, { key: 'details', label: 'Details' }, { key: 'at', label: 'When' }],
          this.store.auditLogs.filter((row) => row.action.startsWith('access.') && inRange(row.createdAt)).map((row) => ({ actor: row.actorLabel, action: row.action, record: row.recordId ?? '—', details: row.metadata ? JSON.stringify(row.metadata) : '—', at: row.createdAt.toISOString() })));
        break;
      case 'privacy-summary':
        set([{ key: 'reference', label: 'Reference' }, { key: 'type', label: 'Type' }, { key: 'status', label: 'Status' }, { key: 'received', label: 'Received' }, { key: 'due', label: 'Due' }, { key: 'resolution', label: 'Resolution' }],
          this.store.privacyRequests.filter((row) => entityIds.includes(row.entityId)).map((row) => ({ reference: row.id, type: row.type, status: row.status, received: dayLabel(row.receivedAt), due: dayLabel(row.dueAt), resolution: row.outcomeNote ?? '—' })));
        break;
      default:
        throw new NotFoundException('Report not found.');
    }

    return {
      key,
      title: meta.title,
      group: meta.group,
      generatedAt: new Date(),
      sample: true,
      filters: { entityId: filters.entityId ?? null, from: filters.from ?? null, to: filters.to ?? null, status: filters.status ?? null, q: filters.q ?? null },
      columns,
      rows,
      rowCount: rows.length,
    };
  }

  // ---- Settings ----
  settings() {
    return { sample: true, generatedAt: new Date(), settings: this.store.demoSettings };
  }

  updateSettings(user: AuthenticatedUser, category: string, values: Record<string, string | boolean>) {
    const all = this.store.demoSettings as unknown as Record<string, Record<string, unknown>>;
    const target = all[category];
    if (!target) throw new NotFoundException(`Unknown settings category ${category}.`);
    for (const [key, value] of Object.entries(values)) {
      if (!(key in target)) throw new BadRequestException(`Unknown setting ${category}.${key}.`);
      if (typeof target[key] !== typeof value) throw new BadRequestException(`Invalid type for ${category}.${key}.`);
      target[key] = value;
    }
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: 'settings.demo_updated',
      recordType: 'demo_settings',
      recordId: category,
      metadata: { category, values },
    });
    return this.settings();
  }

  // ---- Collections ----
  collections(user: AuthenticatedUser, entityId?: string) {
    const entityIds = this.scopedEntities(user, entityId);
    const apps = this.enrichedApps(user, entityIds).filter((app) => ['active', 'overdue', 'released'].includes(app.status as string));
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const payments = this.payments(user, entityId).filter((payment) => payment.status !== 'reversed');
    const collectedThisMonth = payments
      .filter((payment) => new Date(payment.paidAt) >= monthStart)
      .reduce((sum, payment) => sum + centavos(payment.amountPeso), 0);
    const outstanding = apps.reduce((sum, app) => sum + centavos(app.balancePeso), 0);
    const dueRows = apps.filter((app) => centavos(app.balancePeso) > 0);
    const overdueRows = dueRows.filter((app) => app.collectionStatus === 'overdue' || app.status === 'overdue');
    const userName = new Map(this.store.users.map((row) => [row.id, row.displayName]));
    return {
      generatedAt: now,
      sample: true,
      indicators: {
        totalAccountsDue: dueRows.length,
        dueToday: dueRows.filter((app) => app.collectionStatus === 'due_today').length,
        upcomingPayments: dueRows.filter((app) => app.collectionStatus === 'due_soon' || app.collectionStatus === 'current').length,
        overdueAccounts: overdueRows.length,
        totalOutstandingPeso: peso(outstanding),
        collectedThisMonthPeso: peso(collectedThisMonth),
        collectionEfficiencyPercent: outstanding + collectedThisMonth === 0
          ? '0.0'
          : ((collectedThisMonth / (collectedThisMonth + overdueRows.reduce((sum, app) => sum + centavos(app.balancePeso), 0))) * 100).toFixed(1),
      },
      accounts: dueRows
        .map((app) => ({
          applicationId: app.id as string,
          reference: app.reference as string,
          borrowerName: app.borrowerName as string,
          kind: app.kind as string,
          productName: app.productName as string,
          balancePeso: app.balancePeso as string,
          nextDueDate: (app.nextDueDate as string) ?? null,
          status: app.status as string,
          statusLabel: app.statusLabel as string,
          collectionStatus: app.collectionStatus as string,
          assignedCollector: app.assignedCollectorId ? userName.get(app.assignedCollectorId as string) ?? '—' : 'Unassigned',
          promiseToPayDate: (app.promiseToPayDate as string) ?? null,
          promiseAmountPeso: (app.promiseAmountPeso as string) ?? null,
          activities: this.store.workflowCollectionActivities
            .filter((row) => row.applicationId === app.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .map((row) => ({
              id: row.id,
              channel: row.channel,
              outcome: row.outcome,
              promiseDate: row.promiseDate,
              promiseAmountPeso: row.promiseAmountPeso,
              escalated: row.escalated,
              actorLabel: row.actorLabel,
              createdAt: row.createdAt,
            })),
        }))
        .sort((a, b) => centavos(b.balancePeso) - centavos(a.balancePeso)),
    };
  }
}
