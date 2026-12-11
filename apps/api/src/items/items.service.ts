import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import Decimal from 'decimal.js';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { IdentityService } from '../identity/identity.service';
import { PricingService } from '../pricing/pricing.service';
import { CatalogItemRecord, ItemFinancingRecord, MerchantRecord, StoreService } from '../store/store.service';
import { AdjustStockDto, CreateCatalogItemDto, CreateItemFinancingDto, CreateMerchantDto, LinkLoanDto } from './dto';

Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP });

const ITEM_PRODUCT_CODE = 'item_installment';

@Injectable()
export class ItemsService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
    private readonly pricing: PricingService,
  ) {}

  private assertScope(user: AuthenticatedUser, entityId: string): void {
    if (!user.entityIds.includes(entityId)) throw new ForbiddenException('User is not assigned to this entity.');
  }

  private ownPersonId(user: AuthenticatedUser): string | undefined {
    return this.store.persons.find((row) => row.userId === user.id)?.id;
  }

  createMerchant(actor: AuthenticatedUser, dto: CreateMerchantDto): MerchantRecord {
    this.assertScope(actor, dto.entityId);
    const merchant: MerchantRecord = {
      id: this.store.nextId('merch'),
      entityId: dto.entityId,
      name: dto.name,
      permitRef: dto.permitRef,
      payoutAccountMasked: dto.payoutAccountMasked,
      status: 'active',
      createdAt: new Date(),
    };
    this.store.merchants.push(merchant);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: dto.entityId, action: 'items.merchant_created', recordType: 'merchant', recordId: merchant.id, metadata: { name: merchant.name } });
    return merchant;
  }

  listMerchants(user: AuthenticatedUser, entityId?: string): MerchantRecord[] {
    return this.store.merchants.filter((row) => user.entityIds.includes(row.entityId) && (!entityId || row.entityId === entityId));
  }

  createCatalogItem(actor: AuthenticatedUser, dto: CreateCatalogItemDto): CatalogItemRecord {
    this.assertScope(actor, dto.entityId);
    const item: CatalogItemRecord = {
      id: this.store.nextId('item'),
      entityId: dto.entityId,
      merchantId: dto.merchantId,
      name: dto.name,
      category: dto.category,
      cashPricePeso: new Decimal(dto.cashPricePeso).toDecimalPlaces(2).toFixed(2),
      stock: dto.stock,
      status: 'active',
      createdAt: new Date(),
    };
    this.store.catalogItems.push(item);
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: dto.entityId, action: 'items.catalog_created', recordType: 'catalog_item', recordId: item.id, metadata: { name: item.name, category: item.category } });
    return item;
  }

  listCatalog(user: AuthenticatedUser, entityId?: string): CatalogItemRecord[] {
    return this.store.catalogItems.filter((row) => user.entityIds.includes(row.entityId) && (!entityId || row.entityId === entityId));
  }

  adjustStock(actor: AuthenticatedUser, itemId: string, dto: AdjustStockDto): CatalogItemRecord {
    const item = this.store.catalogItems.find((row) => row.id === itemId);
    if (!item) throw new NotFoundException('Catalog item not found.');
    this.assertScope(actor, item.entityId);
    const next = item.stock + dto.delta;
    if (next < 0) throw new BadRequestException('Stock cannot go below zero.');
    item.stock = next;
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: item.entityId, action: 'items.stock_adjusted', recordType: 'catalog_item', recordId: item.id, metadata: { delta: dto.delta, stock: item.stock } });
    return item;
  }

  createFinancing(user: AuthenticatedUser, dto: CreateItemFinancingDto): ItemFinancingRecord {
    this.assertScope(user, dto.entityId);
    const item = this.store.catalogItems.find((row) => row.id === dto.catalogItemId && row.entityId === dto.entityId);
    if (!item) throw new NotFoundException('Catalog item not found for this entity.');
    if (item.status !== 'active') throw new ConflictException('Catalog item is not active.');
    if (item.stock <= 0) throw new ConflictException('Item is out of stock.');
    const product = this.store.products.find((row) => row.entityId === dto.entityId && row.code === ITEM_PRODUCT_CODE);
    if (!product) throw new NotFoundException('Item installment product is not configured for this entity.');
    const person = this.identity.getOrCreatePerson(user);
    const disclosure = this.pricing.createDisclosure(user, {
      entityId: dto.entityId,
      productId: product.id,
      amountPeso: Number(item.cashPricePeso),
      months: dto.months,
    });
    const financing: ItemFinancingRecord = {
      id: this.store.nextId('fin'),
      entityId: dto.entityId,
      personId: person.id,
      catalogItemId: item.id,
      applicationId: dto.applicationId,
      disclosureId: disclosure.id,
      cashPricePeso: item.cashPricePeso,
      amountFinancedPeso: item.cashPricePeso,
      months: dto.months,
      status: 'pending_delivery',
      createdAt: new Date(),
    };
    this.store.itemFinancings.push(financing);
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: dto.entityId, action: 'items.financing_created', recordType: 'item_financing', recordId: financing.id, metadata: { catalogItemId: item.id, months: dto.months } });
    return financing;
  }

  private getFinancingOrThrow(id: string): ItemFinancingRecord {
    const financing = this.store.itemFinancings.find((row) => row.id === id);
    if (!financing) throw new NotFoundException('Item financing not found.');
    return financing;
  }

  listFinancings(user: AuthenticatedUser, entityId?: string): ItemFinancingRecord[] {
    const staff = user.permissions.includes('items:write');
    const personId = this.ownPersonId(user);
    return this.store.itemFinancings.filter((row) =>
      staff
        ? user.entityIds.includes(row.entityId) && (!entityId || row.entityId === entityId)
        : personId !== undefined && row.personId === personId && (!entityId || row.entityId === entityId),
    );
  }

  confirmDelivery(user: AuthenticatedUser, id: string): ItemFinancingRecord {
    const financing = this.getFinancingOrThrow(id);
    const personId = this.ownPersonId(user);
    if (!personId || financing.personId !== personId) throw new ForbiddenException('Only the borrower can confirm delivery.');
    if (financing.status !== 'pending_delivery') throw new ConflictException('Financing is not awaiting delivery confirmation.');
    const item = this.store.catalogItems.find((row) => row.id === financing.catalogItemId);
    if (!item || item.stock <= 0) throw new ConflictException('Item is out of stock.');
    item.stock -= 1;
    financing.status = 'delivered';
    financing.deliveredAt = new Date();
    this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, entityId: financing.entityId, action: 'items.delivery_confirmed', recordType: 'item_financing', recordId: financing.id });
    return financing;
  }

  linkLoan(actor: AuthenticatedUser, id: string, dto: LinkLoanDto): ItemFinancingRecord {
    const financing = this.getFinancingOrThrow(id);
    this.assertScope(actor, financing.entityId);
    const loan = this.store.loanAccounts.find((row) => row.id === dto.loanAccountId);
    if (!loan || loan.entityId !== financing.entityId) throw new NotFoundException('Loan not found for this entity.');
    financing.loanAccountId = loan.id;
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: financing.entityId, action: 'items.loan_linked', recordType: 'item_financing', recordId: financing.id, metadata: { loanAccountId: loan.id } });
    return financing;
  }

  transferOwnership(actor: AuthenticatedUser, id: string): ItemFinancingRecord {
    const financing = this.getFinancingOrThrow(id);
    this.assertScope(actor, financing.entityId);
    if (financing.status !== 'delivered') throw new ConflictException('Ownership can only transfer after delivery.');
    if (!financing.loanAccountId) throw new BadRequestException('Link a loan account before transferring ownership.');
    const loan = this.store.loanAccounts.find((row) => row.id === financing.loanAccountId);
    if (!loan || loan.status !== 'paid') {
      throw new BadRequestException('Ownership transfers only after the final payment — linked loan is not fully paid.');
    }
    financing.status = 'owned';
    financing.ownershipTransferredAt = new Date();
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: financing.entityId, action: 'items.ownership_transferred', recordType: 'item_financing', recordId: financing.id });
    return financing;
  }
}
