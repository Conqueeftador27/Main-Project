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

  it('hard-blocks MC 14 ceiling breaches for covered small loans', () => {
    const { pricing } = makePricing();
    const productId = makeFlatProduct(pricing, 'pricey_test', 7, [4], 'outstanding_balance');
    const q = pricing.quote(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 10000, months: 4 });
    expect(q.coverage.covered).toBe(true);
    expect(q.caps.allowed).toBe(false);
    expect(q.caps.violations.join(' ')).toContain('Nominal interest');
    expect(() =>
      pricing.createDisclosure(borrower, { entityId: 'ent_sec_sample', productId, amountPeso: 10000, months: 4 }),
    ).toThrow();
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
