import { createHash } from 'node:crypto';
import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { IdentityService } from './identity.service';
import { PrivacyService } from '../privacy/privacy.service';

const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function makeServices() {
  const env = getEnvironment({
    nodeEnv: 'test',
    jwtSecret: 'test-secret',
    otpPepper: 'test-pepper',
    seedAdminPassword: 'Admin123!',
    seedBorrowerPassword: 'Borrower123!',
  });
  const store = new StoreService(env);
  const audit = new AuditService(store);
  const identity = new IdentityService(store, audit, env);
  const privacy = new PrivacyService(store, audit, identity);
  return { identity, privacy, store };
}

const borrower: AuthenticatedUser = {
  id: 'user_borrower_sample',
  email: 'borrower@example.com',
  mobile: '+639175550142',
  displayName: 'Maria Dela Cruz (SAMPLE)',
  roles: ['borrower'],
  permissions: ['profile:read'],
  entityIds: ['ent_sec_sample'],
};

const loanOfficer: AuthenticatedUser = {
  id: 'user_loan_officer_sample',
  displayName: 'Loan Officer (SAMPLE)',
  roles: ['loan_officer'],
  permissions: ['entities:read', 'kyc:review', 'profile:read'],
  entityIds: ['ent_sec_sample'],
};

const dpo: AuthenticatedUser = {
  id: 'user_dpo_sample',
  displayName: 'DPO (SAMPLE)',
  roles: ['dpo'],
  permissions: ['privacy:requests:read', 'privacy:requests:edit', 'privacy:breach:read', 'privacy:breach:edit', 'audit:read', 'profile:read'],
  entityIds: ['ent_sec_sample'],
};

describe('IdentityService (M6 sandbox)', () => {
  it('exposes the seeded person/account and gates lender-account creation', () => {
    const { identity } = makeServices();
    const profile = identity.getMyProfile(borrower);
    expect(profile.person.id).toBe('person_maria_sample');
    expect(profile.accounts.map((a) => a.type)).toContain('borrower');

    const lender = identity.createAccount(borrower, { entityId: 'ent_sec_sample', type: 'lender' });
    expect(lender.gated).toContain('REG-D01');
    expect(() => identity.createAccount(borrower, { entityId: 'ent_sec_sample', type: 'borrower' })).toThrow();
  });

  it('validates document magic bytes, signs URLs, and supports review', () => {
    const { identity } = makeServices();
    const doc = identity.registerDocument(borrower, {
      entityId: 'ent_sec_sample',
      docType: 'gov_id',
      fileName: 'id.png',
      contentType: 'image/png',
      contentBase64: PNG_1X1,
    });
    expect(doc.status).toBe('pending');
    expect(doc.contentHash).toBe(createHash('sha256').update(Buffer.from(PNG_1X1, 'base64')).digest('hex'));
    expect((doc as { contentBase64?: string }).contentBase64).toBeUndefined();

    const textAsPng = Buffer.from('not actually a png').toString('base64');
    expect(() =>
      identity.registerDocument(borrower, {
        entityId: 'ent_sec_sample',
        docType: 'gov_id',
        fileName: 'fake.png',
        contentType: 'image/png',
        contentBase64: textAsPng,
      }),
    ).toThrow();

    const signed = identity.createSignedUrl(borrower, doc.id);
    const token = new URL(signed.url, 'http://localhost').searchParams.get('token')!;
    const content = identity.getDocumentContent(doc.id, token);
    expect(content.fileName).toBe('id.png');
    expect(() => identity.getDocumentContent(doc.id, 'tampered-token')).toThrow();

    expect(identity.reviewQueue(loanOfficer).some((d) => d.id === doc.id)).toBe(true);
    expect(() => identity.reviewDocument(loanOfficer, doc.id, { decision: 'reject' })).toThrow();
    const rejected = identity.reviewDocument(loanOfficer, doc.id, { decision: 'reject', reason: 'Blurry photo (SAMPLE)' });
    expect(rejected.status).toBe('rejected');
    expect(rejected.rejectionReason).toContain('Blurry');
  });

  it('records granular consents and enforces withdrawal', () => {
    const { identity } = makeServices();
    const granted = identity.recordConsent(borrower, { entityId: 'ent_sec_sample', purpose: 'marketing', granted: true });
    expect(granted.noticeVersion).toBe('2026.1');
    expect(identity.hasActiveConsent(borrower, 'ent_sec_sample', 'marketing')).toBe(true);

    identity.recordConsent(borrower, { entityId: 'ent_sec_sample', purpose: 'marketing', granted: false });
    expect(identity.hasActiveConsent(borrower, 'ent_sec_sample', 'marketing')).toBe(false);
    const current = identity.currentConsents(borrower, 'ent_sec_sample');
    expect(current.find((c) => c.purpose === 'marketing')?.granted).toBe(false);
    expect(current.find((c) => c.purpose === 'service')?.granted).toBe(false);
  });
});

describe('PrivacyService (M6 sandbox)', () => {
  it('runs a data-subject request from received to completed', () => {
    const { privacy } = makeServices();
    const created = privacy.createRequest(borrower, { entityId: 'ent_sec_sample', type: 'access' });
    expect(created.status).toBe('received');
    expect(created.dueAt.getTime()).toBeGreaterThan(Date.now());
    expect(privacy.listMine(borrower).map((r) => r.id)).toContain(created.id);

    const acked = privacy.acknowledge(dpo, created.id);
    expect(acked.status).toBe('acknowledged');
    const done = privacy.complete(dpo, created.id, 'Copy exported (simulated)');
    expect(done.status).toBe('completed');
    expect(done.outcomeNote).toContain('simulated');
  });

  it('tracks breach-incident steps and the 72-hour clock, entity-scoped', () => {
    const { privacy } = makeServices();
    const breach = privacy.createBreach(dpo, {
      entityId: 'ent_sec_sample',
      title: 'SAMPLE incident',
      summary: 'Simulated breach for workflow testing',
      subjectsAffected: 240,
    });
    expect(breach.steps).toHaveLength(5);
    expect(breach.elapsedHours).toBeGreaterThanOrEqual(0);
    expect(breach.notificationOverdue).toBe(false);

    const updated = privacy.completeStep(dpo, breach.id, 'npc_notified') as typeof breach & { steps: Array<{ key: string; completedAt?: Date }> };
    expect(updated.steps.find((s) => s.key === 'npc_notified')?.completedAt).toBeTruthy();

    const coopOnlyDpo: AuthenticatedUser = { ...dpo, entityIds: ['ent_coop_sample'] };
    expect(() => privacy.getBreach(coopOnlyDpo, breach.id)).toThrow();
  });
});
