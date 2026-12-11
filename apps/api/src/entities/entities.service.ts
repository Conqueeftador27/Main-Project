import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { OlpRegistrationRecord, OrganizationRecord, StoreService, EntityType } from '../store/store.service';
import { CreateEntityDto, CreateOlpDto, UpsertLicenseDto } from './dto';

const MAX_OLPS_PER_ENTITY = 5;

@Injectable()
export class EntitiesService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
  ) {}

  assertEntityAccess(user: AuthenticatedUser, entityId: string): void {
    if (!user.entityIds.includes(entityId)) {
      throw new ForbiddenException('User is not assigned to this entity.');
    }
  }

  private getOrganizationOrThrow(entityId: string): OrganizationRecord {
    const org = this.store.organizations.find((row) => row.id === entityId);
    if (!org) throw new NotFoundException('Entity not found.');
    return org;
  }

  listOrganizations(user: AuthenticatedUser): OrganizationRecord[] {
    return this.store.organizations.filter((org) => user.entityIds.includes(org.id));
  }

  getOrganization(user: AuthenticatedUser, entityId: string): OrganizationRecord {
    this.assertEntityAccess(user, entityId);
    return this.getOrganizationOrThrow(entityId);
  }

  createOrganization(actor: AuthenticatedUser, dto: CreateEntityDto): OrganizationRecord {
    const now = new Date();
    const org: OrganizationRecord = {
      id: this.store.nextId('ent'),
      legalName: dto.legalName,
      type: dto.type as EntityType,
      status: 'sandbox',
      timezone: dto.timezone ?? 'Asia/Manila',
      complaintsEmail: dto.complaintsEmail,
      supportPhone: dto.supportPhone,
      createdAt: now,
      updatedAt: now,
    };
    this.store.organizations.push(org);
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId: org.id,
      action: 'entity.created',
      recordType: 'organization',
      recordId: org.id,
      metadata: { type: org.type, legalName: org.legalName },
    });
    return org;
  }

  getLicenseDisplay(user: AuthenticatedUser, entityId: string) {
    this.assertEntityAccess(user, entityId);
    const org = this.getOrganizationOrThrow(entityId);
    const license = [...this.store.licenses].reverse().find((row) => row.entityId === entityId);
    const olps = this.store.olpRegistrations.filter((row) => row.entityId === entityId && row.status !== 'retired');
    return {
      entityId: org.id,
      corporateName: org.legalName,
      regulator: license?.regulator ?? null,
      secRegistrationNumber: license?.regulator === 'SEC' ? license.registrationNumber : null,
      cdaRegistrationNumber: license?.regulator === 'CDA' ? license.registrationNumber : null,
      certificateAuthorityNumber: license?.certificateNumber ?? null,
      licenseStatus: license?.status ?? 'not_registered',
      complaintsEmail: org.complaintsEmail ?? null,
      supportPhone: org.supportPhone ?? null,
      olpBrandNames: olps.map((olp) => olp.brandName),
      displayedAt: new Date(),
    };
  }

  upsertLicense(actor: AuthenticatedUser, entityId: string, dto: UpsertLicenseDto) {
    this.assertEntityAccess(actor, entityId);
    this.getOrganizationOrThrow(entityId);
    let license = this.store.licenses.find((row) => row.entityId === entityId && row.regulator === dto.regulator);
    if (!license) {
      license = {
        id: this.store.nextId('lic'),
        entityId,
        regulator: dto.regulator,
        registrationNumber: dto.registrationNumber,
        certificateNumber: dto.certificateNumber,
        capitalTierPeso: dto.capitalTierPeso?.toString(),
        status: dto.status ?? 'sandbox_only',
        effectiveAt: new Date(),
      };
      this.store.licenses.push(license);
    } else {
      license.registrationNumber = dto.registrationNumber;
      license.certificateNumber = dto.certificateNumber;
      license.capitalTierPeso = dto.capitalTierPeso?.toString() ?? license.capitalTierPeso;
      license.status = dto.status ?? license.status;
    }
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId,
      action: 'license.upserted',
      recordType: 'entity_license',
      recordId: license.id,
      metadata: { regulator: license.regulator, status: license.status },
    });
    return license;
  }

  listOlps(user: AuthenticatedUser, entityId: string): OlpRegistrationRecord[] {
    this.assertEntityAccess(user, entityId);
    this.getOrganizationOrThrow(entityId);
    return this.store.olpRegistrations.filter((row) => row.entityId === entityId);
  }

  createOlp(actor: AuthenticatedUser, entityId: string, dto: CreateOlpDto): OlpRegistrationRecord {
    this.assertEntityAccess(actor, entityId);
    this.getOrganizationOrThrow(entityId);
    const countable = this.store.olpRegistrations.filter(
      (row) => row.entityId === entityId && row.status !== 'retired' && row.status !== 'delisted',
    );
    if (countable.length >= MAX_OLPS_PER_ENTITY) {
      throw new ConflictException(`Maximum of ${MAX_OLPS_PER_ENTITY} OLPs per entity reached.`);
    }
    if (countable.some((row) => row.brandName.toLowerCase() === dto.brandName.trim().toLowerCase())) {
      throw new ConflictException('An OLP with this brand name already exists for this entity.');
    }
    const now = new Date();
    const lockInEndsAt = new Date(now);
    lockInEndsAt.setUTCMonth(lockInEndsAt.getUTCMonth() + 60);
    const olp: OlpRegistrationRecord = {
      id: this.store.nextId('olp'),
      entityId,
      brandName: dto.brandName.trim(),
      appId: dto.appId,
      domains: dto.domains ?? [],
      storeLinks: dto.storeLinks ?? [],
      disclosureDate: now,
      lockInEndsAt,
      status: 'sandbox_only',
    };
    this.store.olpRegistrations.push(olp);
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId,
      action: 'olp.created',
      recordType: 'olp_registration',
      recordId: olp.id,
      metadata: { brandName: olp.brandName, lockInEndsAt: olp.lockInEndsAt.toISOString() },
    });
    return olp;
  }
}
