import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { IdentityService } from '../identity/identity.service';
import { PricingService } from './pricing.service';

function makePricing() {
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
  const pricing = new PricingService(store, audit, identity);
  return { pricing, store };
}

const borrower: AuthenticatedUser = {
  id: 'user_borrower_sample',
  displayName: 'Maria Dela Cruz (SAMPLE)',
  roles: ['borrower'],
  permissions: ['profile:read', 'pricing:read'],
  entityIds: ['ent_sec_sample'],
};

const admin: AuthenticatedUser = {
  id: 'user_admin_sample',
  displayName: 'Admin',
  roles: ['super_admin'],
  permissions: ['pricing:read', 'pricing:write', 'entities:read'],
  entityIds: ['ent_sec_sample', 'ent_coop_sample'],
};

function makeFlatProduct(pricing: PricingService, code: string, rate: number, terms: number[], method: 'flat' | 'outstanding_balance') {
  const product = pricing.createProduct(admin, { entityId: 'ent_sec_sample', code, name: code, kind: 'cash' });
  const version = pricing.createTermsVersion(admin, product.id, {
    versionLabel: 'test v1',
    minAmountPeso: 1000,
    maxAmountPeso: 500000,
    allowedTermsMonths: terms,
    interestMethod: method,
    nominalMonthlyRatePercent: rate,
    feePercent: 1,
    latePenaltyMonthlyPercent: 5,
  });
  pricing.activateVersion(admin, version.id);
  return product.id;
}

describe('PricingService (M7 sandbox engine)', () => {
  it('computes outstanding-balance interest below flat for the same terms', () => {
    const { pricing } = makePricing();
    const q = pricing.quote(borrower, { entityId: 'ent_sec_sample', productId: 'prod_salary_sec', amountPeso: 20000, months: 6 });
    expect(q.interestMethod).toBe('outstanding_balance');
    expect(q.financeChargePeso).toBe('1600.00');
    expect(q.totalPayablePeso).toBe('21600.00');
    expect(q.schedule).toHaveLength(6);
    const principalSum = q.schedule.reduce((sum, r) => sum + Number(r.principalDue), 0);
    expect(principalSum).toBeCloseTo(20000, 2);

    const eir = Number(q.eirMonthlyPercent);
    expect(eir).toBeGreaterThan(2);
    expect(eir).toBeLessThan(5);
  });

  it('computes flat interest on the original principal', () => {
    const { pricing } = makePricing();
    const productId = makeFlatProduct(pricing, 'flat_test', 2, [6], 'flat');
    const q = pricing.quote(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 20000, months: 6 });
    expect(q.financeChargePeso).toBe('2600.00');
    expect(q.totalPayablePeso).toBe('22600.00');
  });

  it('automatically caps covered small-loan interest and freezes the adjusted disclosure', () => {
    const { pricing } = makePricing();
    const productId = makeFlatProduct(pricing, 'pricey_test', 7, [4], 'outstanding_balance');
    const q = pricing.quote(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 10000, months: 4 });
    expect(q.coverage.covered).toBe(true);
    expect(q.caps.allowed).toBe(true);
    expect(q.nirMonthlyPercent).toBe('6.00');
    expect(q.caps.adjustments.join(' ')).toContain('Nominal interest capped');
    const disclosure = pricing.createDisclosure(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 10000, months: 4 });
    expect(disclosure.nirMonthlyPercent).toBe(q.nirMonthlyPercent);
    expect(disclosure.caps.adjustments).toEqual(q.caps.adjustments);
    expect(disclosure.schedule).toEqual(q.schedule);
  });

  it('caps fees, late penalty and flat interest to satisfy every covered ceiling', () => {
    const { pricing, store } = makePricing();
    const productId = makeFlatProduct(pricing, 'high_fee_test', 15, [4, 6], 'flat');
    const version = store.productTermsVersions.find((row) => row.productId === productId)!;
    version.feePercent = '90.00';
    version.latePenaltyMonthlyPercent = '9.00';
    const q = pricing.quote(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 10000, months: 4 });
    expect(q.caps.allowed).toBe(true);
    expect(Number(q.nirMonthlyPercent)).toBeLessThanOrEqual(6);
    expect(Number(q.eirMonthlyPercent)).toBeLessThanOrEqual(12);
    expect(Number(q.financeChargePeso)).toBeLessThanOrEqual(10000);
    expect(q.latePenaltyMonthlyPercent).toBe('5.00');
    expect(Number(q.feePercent)).toBeLessThan(90);
    expect(q.caps.adjustments).toHaveLength(3);
    expect(version.nominalMonthlyRatePercent).toBe('15.00'); // Product version remains unchanged.
    const outside = pricing.quote(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 10000, months: 6 });
    expect(outside.coverage.covered).toBe(false);
    expect(outside.nirMonthlyPercent).toBe('15.00');
    expect(outside.feePercent).toBe('90.00');
    expect(outside.caps.adjustments).toHaveLength(0);
  });

  it('lists versions scoped to the product entity', () => {
    const { pricing } = makePricing();
    const versions = pricing.listVersions(admin, 'prod_salary_sec');
    expect(versions).toHaveLength(1);
    expect(versions[0].status).toBe('active');
    const outsider = { ...admin, entityIds: ['ent_coop_sample'] };
    expect(() => pricing.listVersions(outsider, 'prod_salary_sec')).toThrow();
  });

  it('freezes a hashed disclosure and records borrower acknowledgement', () => {
    const { pricing } = makePricing();
    const record = pricing.createDisclosure(borrower, {
      entityId: 'ent_sec_sample',
      productId: 'prod_salary_sec',
      amountPeso: 20000,
      months: 6,
    });
    expect(record.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(record.acknowledgedAt).toBeUndefined();
    const acked = pricing.acknowledgeDisclosure(borrower, record.id);
    expect(acked.acknowledgedAt).toBeTruthy();
    expect(pricing.getDisclosure(admin, record.id).id).toBe(record.id);
  });
});
