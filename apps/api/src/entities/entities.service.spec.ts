import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { EntitiesService } from './entities.service';
import { StoreService } from '../store/store.service';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { ApprovalLimitsService } from './approval-limits.service';

function makeEntities() {
  const env = getEnvironment({
    nodeEnv: 'test',
    jwtSecret: 'test-secret',
    otpPepper: 'test-pepper',
    seedAdminPassword: 'Admin123!',
    seedBorrowerPassword: 'Borrower123!',
  });
  const store = new StoreService(env);
  const audit = new AuditService(store);
  const entities = new EntitiesService(store, audit);
  return { entities, approvalLimits: new ApprovalLimitsService(store, entities), store };
}

const admin: AuthenticatedUser = {
  id: 'user_admin_sample',
  displayName: 'Admin',
  roles: ['super_admin'],
  permissions: ['entities:read', 'entities:write', 'licenses:read', 'licenses:write', 'olps:read', 'olps:write'],
  entityIds: ['ent_sec_sample', 'ent_coop_sample'],
};

describe('EntitiesService (sandbox foundation)', () => {
  it('returns scoped license display for an assigned entity', () => {
    const { entities } = makeEntities();
    const display = entities.getLicenseDisplay(admin, 'ent_sec_sample');
    expect(display.corporateName).toContain('SAMPLE');
    expect(display.certificateAuthorityNumber).toBe('SAMPLE-CA-0000');
    expect(display.olpBrandNames).toContain('Marketplace Lending (SAMPLE)');
  });

  it('enforces entity scope and the five-OLP ceiling', () => {
    const { entities } = makeEntities();
    const outsider: AuthenticatedUser = { ...admin, entityIds: ['ent_coop_sample'] };
    expect(() => entities.getLicenseDisplay(outsider, 'ent_sec_sample')).toThrow();

    for (let i = 2; i <= 5; i += 1) {
      entities.createOlp(admin, 'ent_sec_sample', { brandName: `Brand ${i} (SAMPLE)` });
    }
    expect(() => entities.createOlp(admin, 'ent_sec_sample', { brandName: 'One Too Many (SAMPLE)' })).toThrow();
  });

  it('checks approval limits with co-approval thresholds, entity-scoped', () => {
    const { approvalLimits } = makeEntities();
    expect(approvalLimits.check(admin, 'ent_sec_sample', 200_000)).toMatchObject({ allowed: true, requiresCoApproval: false });
    expect(approvalLimits.check(admin, 'ent_sec_sample', 300_000)).toMatchObject({ allowed: true, requiresCoApproval: true });
    expect(approvalLimits.check(admin, 'ent_sec_sample', 2_000_000)).toMatchObject({ allowed: false });

    const borrower: AuthenticatedUser = {
      id: 'user_borrower_sample',
      displayName: 'Borrower',
      roles: ['borrower'],
      permissions: ['profile:read'],
      entityIds: ['ent_sec_sample'],
    };
    expect(approvalLimits.listForUser(borrower, 'ent_sec_sample')).toEqual([]);
    expect(approvalLimits.check(borrower, 'ent_sec_sample', 1000).allowed).toBe(false);

    const outsider: AuthenticatedUser = { ...admin, entityIds: ['ent_coop_sample'] };
    expect(() => approvalLimits.check(outsider, 'ent_sec_sample', 1000)).toThrow();
  });
});
