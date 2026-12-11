import { getEnvironment } from '../config/environment';
import { AuditService } from '../audit/audit.service';
import { StoreService } from '../store/store.service';
import { IdentityService } from '../identity/identity.service';
import { PricingService } from '../pricing/pricing.service';
import { ItemsService } from './items.service';
import { admin, borrower } from '../testing/world';

function makeItems() {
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
  const items = new ItemsService(store, audit, identity, pricing);
  return { items, store };
}

describe('ItemsService (M11 sandbox)', () => {
  it('creates financing with a frozen disclosure, delivers, and transfers ownership only when paid', () => {
    const { items, store } = makeItems();
    const financing = items.createFinancing(borrower, {
      entityId: 'ent_sec_sample',
      catalogItemId: 'item_laptop_sample',
      months: 12,
    });
    expect(financing.status).toBe('pending_delivery');
    expect(financing.disclosureId).toBeTruthy();

    // Ownership cannot transfer before delivery / loan linkage.
    expect(() => items.transferOwnership(admin, financing.id)).toThrow();

    const delivered = items.confirmDelivery(borrower, financing.id);
    expect(delivered.status).toBe('delivered');
    expect(store.catalogItems.find((i) => i.id === 'item_laptop_sample')?.stock).toBe(5);

    // Link a paid loan (standing in for the M8→M9→M10 chain).
    store.loanAccounts.push({
      id: 'loan_paid_manual',
      entityId: 'ent_sec_sample',
      applicationId: 'app_manual',
      personId: 'person_maria_sample',
      productId: 'prod_item_sec',
      termsVersionId: 'ver_item_v1',
      disclosureId: financing.disclosureId!,
      principalPeso: '35000.00',
      months: 12,
      status: 'paid',
      schedule: [],
      createdAt: new Date(),
    });
    items.linkLoan(admin, financing.id, { loanAccountId: 'loan_paid_manual' });
    const owned = items.transferOwnership(admin, financing.id);
    expect(owned.status).toBe('owned');
    expect(owned.ownershipTransferredAt).toBeTruthy();
  });

  it('rejects financing an out-of-stock item', () => {
    const { items } = makeItems();
    expect(() =>
      items.createFinancing(borrower, { entityId: 'ent_sec_sample', catalogItemId: 'item_washer_sample', months: 12 }),
    ).toThrow();
  });
});
