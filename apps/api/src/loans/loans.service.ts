import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { DisbursementRecord, LoanAccountRecord, StoreService } from '../store/store.service';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import { PAYMENT_PROVIDER, PaymentProvider } from '../providers/payment-provider.interface';
import { verifyPayMongoSignature } from '../providers/paymongo-signature';
import { NotificationsService } from '../notifications/notifications.service';
import { BookLoanDto } from './dto';

@Injectable()
export class LoansService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
    @Inject(ENVIRONMENT) private readonly env: EnvironmentConfig,
    private readonly notifications: NotificationsService,
  ) {}

  private assertScope(user: AuthenticatedUser, entityId: string): void {
    if (!user.entityIds.includes(entityId)) throw new ForbiddenException('User is not assigned to this entity.');
  }

  private ownPersonId(user: AuthenticatedUser): string | undefined {
    return this.store.persons.find((row) => row.userId === user.id)?.id;
  }

  async bookFromApplication(actor: AuthenticatedUser, dto: BookLoanDto): Promise<{ loan: LoanAccountRecord; disbursement: DisbursementRecord }> {
    const app = this.store.loanApplications.find((row) => row.id === dto.applicationId);
    if (!app) throw new NotFoundException('Application not found.');
    this.assertScope(actor, app.entityId);
    if (app.status !== 'approved') throw new ConflictException('Only an approved application can be booked as a loan.');
    if (this.store.loanAccounts.some((row) => row.applicationId === app.id)) {
      throw new ConflictException('A loan already exists for this application.');
    }
    const disclosure = this.store.disclosures.find((row) => row.id === app.disclosureId);
    if (!disclosure) throw new BadRequestException('Application has no frozen disclosure statement.');

    const now = new Date();
    const loan: LoanAccountRecord = {
      id: this.store.nextId('loan'),
      entityId: app.entityId,
      applicationId: app.id,
      personId: app.personId,
      productId: app.productId,
      termsVersionId: app.termsVersionId,
      disclosureId: disclosure.id,
      principalPeso: app.amountPeso,
      months: app.months,
      status: 'pending_disbursement',
      schedule: disclosure.schedule.map((row) => ({ ...row })),
      createdAt: now,
    };
    this.store.loanAccounts.push(loan);

    const disbursement: DisbursementRecord = {
      id: this.store.nextId('disb'),
      entityId: app.entityId,
      kind: 'loan',
      loanAccountId: loan.id,
      amountPeso: app.amountPeso,
      method: dto.method,
      destinationMasked: dto.destinationMasked,
      providerRef: '',
      status: 'pending',
      initiatedByUserId: actor.id,
      createdAt: now,
    };
    this.store.disbursements.push(disbursement);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: app.entityId, action: 'loan.booked', recordType: 'loan_account', recordId: loan.id, metadata: { applicationId: app.id } });

    const person = this.store.persons.find((row) => row.id === app.personId);
    try {
      const result = await this.provider.initiateDisbursement({
        amountCentavos: Math.round(Number(app.amountPeso) * 100),
        method: dto.method,
        destinationAccountNumber: dto.destinationAccountNumber ?? dto.destinationMasked,
        destinationAccountName: dto.destinationAccountName ?? person?.legalName ?? 'Borrower (SAMPLE)',
        destinationBic: dto.destinationBic ?? '',
        reference: disbursement.id,
        purpose: 'Loan disbursement',
        description: `Application ${app.id}`,
        metadata: { applicationId: app.id, loanAccountId: loan.id },
      });
      disbursement.providerRef = result.providerRef;
      if (result.status === 'failed') disbursement.status = 'failed';
    } catch (err) {
      disbursement.status = 'failed';
      const message = err instanceof Error ? err.message : 'Provider initiation failed';
      this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: app.entityId, action: 'disbursement.provider_failed', recordType: 'disbursement', recordId: disbursement.id, metadata: { provider: this.provider.name, message } });
      throw err instanceof BadGatewayException ? err : new BadGatewayException(message);
    }
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: app.entityId, action: 'disbursement.initiated', recordType: 'disbursement', recordId: disbursement.id, metadata: { kind: 'loan', method: dto.method, provider: this.provider.name } });
    return { loan, disbursement };
  }

  confirmDisbursement(actor: AuthenticatedUser, disbursementId: string): DisbursementRecord {
    const disbursement = this.store.disbursements.find((row) => row.id === disbursementId);
    if (!disbursement) throw new NotFoundException('Disbursement not found.');
    this.assertScope(actor, disbursement.entityId);
    if (disbursement.status !== 'pending') throw new ConflictException('Disbursement is not pending.');
    if (disbursement.initiatedByUserId === actor.id) {
      throw new ForbiddenException('Maker-checker: the initiator cannot confirm their own disbursement.');
    }
    this.applyConfirmed(disbursement, actor.id);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: disbursement.entityId, action: 'disbursement.confirmed', recordType: 'disbursement', recordId: disbursement.id, metadata: { kind: disbursement.kind } });
    return disbursement;
  }

  private applyConfirmed(disbursement: DisbursementRecord, confirmedByUserId?: string): void {
    const now = new Date();
    disbursement.status = 'confirmed';
    if (confirmedByUserId) disbursement.confirmedByUserId = confirmedByUserId;
    disbursement.confirmedAt = now;
    if (disbursement.kind === 'loan' && disbursement.loanAccountId) {
      const loan = this.store.loanAccounts.find((row) => row.id === disbursement.loanAccountId);
      if (loan && loan.status === 'pending_disbursement') {
        loan.status = 'active';
        loan.disbursedAt = now;
        this.notifications.notify({
          entityId: loan.entityId,
          personId: loan.personId,
          type: 'loan_disbursed',
          title: 'Loan disbursed',
          body: 'Your loan funds were released. Your first payment schedule is in My loans.',
        });
      }
    }
  }

  /**
   * PayMongo transfer webhook (signature-verified, event-deduped).
   * Manual maker-checker confirmation remains the sandbox path; a verified
   * provider callback is stronger external evidence and may auto-confirm.
   */
  handleProviderWebhook(rawBody: string, signatureHeader?: string): { received: boolean; duplicate?: boolean; ignored?: string; disbursementId?: string } {
    if (!this.env.paymongoWebhookSecret) {
      throw new ServiceUnavailableException('PayMongo webhook secret is not configured.');
    }
    let payload: {
      type?: string;
      data?: { id?: string; attributes?: { livemode?: boolean; transfer_id?: string; id?: string; reference_number?: string; status?: string } };
    };
    try {
      payload = JSON.parse(rawBody) as typeof payload;
    } catch {
      throw new BadRequestException('Webhook payload is not valid JSON.');
    }
    const attrs = payload.data?.attributes;
    const valid = verifyPayMongoSignature({
      rawBody,
      signatureHeader,
      webhookSecret: this.env.paymongoWebhookSecret,
      livemode: typeof attrs?.livemode === 'boolean' ? attrs.livemode : undefined,
    });
    if (!valid) throw new UnauthorizedException('Invalid PayMongo webhook signature.');

    const eventId = payload.data?.id;
    if (eventId && this.store.processedWebhookEventIds.includes(eventId)) {
      return { received: true, duplicate: true };
    }
    const type = payload.type;
    if (type !== 'transfer.outward.successful' && type !== 'transfer.outward.failed') {
      if (eventId) this.store.processedWebhookEventIds.push(eventId);
      return { received: true, ignored: type ?? 'unknown' };
    }

    const transferId = attrs?.transfer_id ?? attrs?.id;
    const reference = attrs?.reference_number;
    const disbursement = this.store.disbursements.find(
      (row) =>
        (transferId !== undefined && row.providerRef === transferId) ||
        (reference !== undefined && (row.id === reference || row.id.replaceAll('_', ' ') === reference)),
    );
    if (!disbursement) {
      // Valid signature, but no disbursement matches this event. Reject with 401 so
      // the provider keeps retrying until the disbursement record exists. No state
      // change runs on this path, and the event id is deliberately NOT deduped so
      // retries are re-evaluated.
      this.audit.record({ actorLabel: 'PayMongo webhook', action: 'disbursement.webhook_unmatched', recordType: 'disbursement', metadata: { eventId, type } });
      throw new UnauthorizedException('Webhook event references an unknown disbursement.');
    }
    if (disbursement.status !== 'pending') {
      if (eventId) this.store.processedWebhookEventIds.push(eventId);
      return { received: true, duplicate: true, disbursementId: disbursement.id };
    }

    if (type === 'transfer.outward.failed') {
      disbursement.status = 'failed';
      this.audit.record({ actorLabel: 'PayMongo webhook', entityId: disbursement.entityId, action: 'disbursement.webhook_failed', recordType: 'disbursement', recordId: disbursement.id, metadata: { eventId } });
    } else {
      this.applyConfirmed(disbursement);
      this.audit.record({ actorLabel: 'PayMongo webhook', entityId: disbursement.entityId, action: 'disbursement.webhook_confirmed', recordType: 'disbursement', recordId: disbursement.id, metadata: { eventId } });
    }
    if (eventId) this.store.processedWebhookEventIds.push(eventId);
    return { received: true, disbursementId: disbursement.id };
  }

  listLoans(user: AuthenticatedUser, entityId?: string): LoanAccountRecord[] {
    const staff = user.permissions.includes('loans:disburse');
    const personId = this.ownPersonId(user);
    return this.store.loanAccounts.filter((loan) =>
      staff
        ? user.entityIds.includes(loan.entityId) && (!entityId || loan.entityId === entityId)
        : personId !== undefined && loan.personId === personId && (!entityId || loan.entityId === entityId),
    );
  }

  getLoan(user: AuthenticatedUser, id: string): LoanAccountRecord {
    const loan = this.store.loanAccounts.find((row) => row.id === id);
    if (!loan) throw new NotFoundException('Loan not found.');
    const personId = this.ownPersonId(user);
    const own = personId !== undefined && loan.personId === personId;
    const staff = user.permissions.includes('loans:disburse') && user.entityIds.includes(loan.entityId);
    if (!own && !staff) throw new ForbiddenException('Not allowed to access this loan.');
    return loan;
  }

  listDisbursements(user: AuthenticatedUser, loanAccountId?: string): DisbursementRecord[] {
    return this.store.disbursements.filter((row) =>
      user.entityIds.includes(row.entityId) && (!loanAccountId || row.loanAccountId === loanAccountId),
    );
  }
}
