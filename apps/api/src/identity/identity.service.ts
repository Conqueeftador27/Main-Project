import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as jwt from 'jsonwebtoken';
import { ENVIRONMENT, EnvironmentConfig } from '../config/environment';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { AccountRecord, ConsentPurpose, KycDocumentRecord, PersonRecord, StoreService } from '../store/store.service';
import { CreateAccountDto, RegisterDocumentDto, ReviewDocumentDto, ConsentDto } from './dto';

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
const SIGNED_URL_TTL_SECONDS = 300;

function detectContentKind(buffer: Buffer): 'image/png' | 'image/jpeg' | 'application/pdf' | null {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 4 && buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) return 'application/pdf';
  return null;
}

@Injectable()
export class IdentityService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    @Inject(ENVIRONMENT) private readonly env: EnvironmentConfig,
  ) {}

  assertEntityAccess(user: AuthenticatedUser, entityId: string): void {
    if (!user.entityIds.includes(entityId)) {
      throw new ForbiddenException('User is not assigned to this entity.');
    }
    if (!this.store.organizations.some((org) => org.id === entityId)) {
      throw new NotFoundException('Entity not found.');
    }
  }

  getOrCreatePerson(user: AuthenticatedUser): PersonRecord {
    const existing = this.store.persons.find((row) => row.userId === user.id);
    if (existing) return existing;
    const person: PersonRecord = {
      id: this.store.nextId('person'),
      userId: user.id,
      legalName: user.displayName,
      mobile: user.mobile,
      email: user.email,
      createdAt: new Date(),
    };
    this.store.persons.push(person);
    return person;
  }

  getMyProfile(user: AuthenticatedUser) {
    const person = this.getOrCreatePerson(user);
    return {
      person,
      accounts: this.store.accounts.filter((row) => row.personId === person.id),
    };
  }

  createAccount(user: AuthenticatedUser, dto: CreateAccountDto): AccountRecord & { gated?: string } {
    this.assertEntityAccess(user, dto.entityId);
    const person = this.getOrCreatePerson(user);
    const duplicate = this.store.accounts.some(
      (row) => row.personId === person.id && row.entityId === dto.entityId && row.type === dto.type,
    );
    if (duplicate) throw new ConflictException('An account of this type already exists for this entity.');
    const account: AccountRecord = {
      id: this.store.nextId('acc'),
      entityId: dto.entityId,
      personId: person.id,
      type: dto.type,
      status: 'pending_verification',
      createdAt: new Date(),
    };
    this.store.accounts.push(account);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: dto.entityId,
      action: 'identity.account_created',
      recordType: 'account',
      recordId: account.id,
      metadata: { type: account.type, gated: dto.type === 'lender' ? 'REG-D01' : undefined },
    });
    return dto.type === 'lender' ? { ...account, gated: 'REG-D01 (sandbox record only — no public solicitation until counsel clears the model)' } : account;
  }

  registerDocument(user: AuthenticatedUser, dto: RegisterDocumentDto): KycDocumentRecord {
    this.assertEntityAccess(user, dto.entityId);
    const buffer = Buffer.from(dto.contentBase64, 'base64');
    if (!buffer.length) throw new BadRequestException('Document content is empty.');
    if (buffer.length > MAX_DOCUMENT_BYTES) throw new BadRequestException('Document exceeds the 5 MB sandbox limit.');
    const detected = detectContentKind(buffer);
    if (detected !== dto.contentType) {
      throw new BadRequestException('File content does not match the declared type (magic-byte check failed).');
    }
    const person = this.getOrCreatePerson(user);
    const id = this.store.nextId('doc');
    const doc: KycDocumentRecord = {
      id,
      entityId: dto.entityId,
      personId: person.id,
      docType: dto.docType,
      fileName: dto.fileName,
      contentType: dto.contentType,
      sizeBytes: buffer.length,
      contentHash: createHash('sha256').update(buffer).digest('hex'),
      contentBase64: dto.contentBase64,
      storageKey: `vault/${dto.entityId}/${id}`,
      status: 'pending',
      createdAt: new Date(),
    };
    this.store.kycDocuments.push(doc);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: dto.entityId,
      action: 'identity.document_uploaded',
      recordType: 'kyc_document',
      recordId: doc.id,
      metadata: { docType: doc.docType, sizeBytes: doc.sizeBytes },
    });
    const { contentBase64: _omit, ...safe } = doc;
    return safe as KycDocumentRecord;
  }

  private assertDocumentAccess(user: AuthenticatedUser, doc: KycDocumentRecord): void {
    const person = this.store.persons.find((row) => row.userId === user.id);
    const own = person && doc.personId === person.id;
    const reviewer = user.permissions.includes('kyc:review') && user.entityIds.includes(doc.entityId);
    if (!own && !reviewer) throw new ForbiddenException('Not allowed to access this document.');
  }

  listMyDocuments(user: AuthenticatedUser, entityId?: string): KycDocumentRecord[] {
    const person = this.store.persons.find((row) => row.userId === user.id);
    if (!person) return [];
    return this.store.kycDocuments
      .filter((row) => row.personId === person.id && (!entityId || row.entityId === entityId))
      .map(({ contentBase64: _omit, ...safe }) => safe as KycDocumentRecord);
  }

  reviewQueue(user: AuthenticatedUser): KycDocumentRecord[] {
    return this.store.kycDocuments
      .filter((row) => row.status === 'pending' && user.entityIds.includes(row.entityId))
      .map(({ contentBase64: _omit, ...safe }) => safe as KycDocumentRecord);
  }

  reviewDocument(actor: AuthenticatedUser, docId: string, dto: ReviewDocumentDto): KycDocumentRecord {
    const doc = this.store.kycDocuments.find((row) => row.id === docId);
    if (!doc) throw new NotFoundException('Document not found.');
    if (!actor.entityIds.includes(doc.entityId)) throw new ForbiddenException('User is not assigned to this entity.');
    if (doc.status === 'verified') throw new ConflictException('Document is already verified.');
    if (dto.decision === 'reject' && !dto.reason?.trim()) {
      throw new BadRequestException('A rejection reason is required.');
    }
    doc.status = dto.decision === 'verify' ? 'verified' : 'rejected';
    doc.rejectionReason = dto.decision === 'reject' ? dto.reason : undefined;
    doc.reviewedByUserId = actor.id;
    doc.reviewedAt = new Date();
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId: doc.entityId,
      action: dto.decision === 'verify' ? 'identity.document_verified' : 'identity.document_rejected',
      recordType: 'kyc_document',
      recordId: doc.id,
      metadata: { docType: doc.docType, reason: doc.rejectionReason },
    });
    const { contentBase64: _omit, ...safe } = doc;
    return safe as KycDocumentRecord;
  }

  createSignedUrl(user: AuthenticatedUser, docId: string) {
    const doc = this.store.kycDocuments.find((row) => row.id === docId);
    if (!doc) throw new NotFoundException('Document not found.');
    this.assertDocumentAccess(user, doc);
    const token = jwt.sign({ sub: doc.id, type: 'doc-access', entityId: doc.entityId }, this.env.jwtSecret, {
      expiresIn: SIGNED_URL_TTL_SECONDS,
      algorithm: 'HS256',
    });
    return {
      url: `/api/v1/identity/documents/${doc.id}/content?token=${token}`,
      expiresAt: new Date(Date.now() + SIGNED_URL_TTL_SECONDS * 1000),
      contentType: doc.contentType,
      fileName: doc.fileName,
    };
  }

  getDocumentContent(docId: string, token: string) {
    let payload: { sub?: unknown; type?: unknown; entityId?: unknown };
    try {
      payload = jwt.verify(token, this.env.jwtSecret, { algorithms: ['HS256'] }) as typeof payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired document link.');
    }
    if (payload.type !== 'doc-access' || payload.sub !== docId) {
      throw new UnauthorizedException('Invalid or expired document link.');
    }
    const doc = this.store.kycDocuments.find((row) => row.id === docId);
    if (!doc) throw new NotFoundException('Document not found.');
    return {
      id: doc.id,
      entityId: doc.entityId,
      fileName: doc.fileName,
      contentType: doc.contentType,
      sizeBytes: doc.sizeBytes,
      contentHash: doc.contentHash,
      status: doc.status,
      contentBase64: doc.contentBase64 ?? null,
    };
  }

  currentNotice(entityId: string) {
    return [...this.store.privacyNotices].reverse().find((row) => row.entityId === entityId) ?? null;
  }

  recordConsent(user: AuthenticatedUser, dto: ConsentDto) {
    this.assertEntityAccess(user, dto.entityId);
    const person = this.getOrCreatePerson(user);
    const noticeVersion = dto.noticeVersion ?? this.currentNotice(dto.entityId)?.version;
    if (!noticeVersion) throw new BadRequestException('No active privacy notice for this entity.');
    const record = {
      id: this.store.nextId('consent'),
      entityId: dto.entityId,
      personId: person.id,
      purpose: dto.purpose,
      granted: dto.granted,
      noticeVersion,
      source: 'api',
      createdAt: new Date(),
    };
    this.store.consents.push(record);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: dto.entityId,
      action: dto.granted ? 'identity.consent_granted' : 'identity.consent_withdrawn',
      recordType: 'consent',
      recordId: record.id,
      metadata: { purpose: dto.purpose, noticeVersion },
    });
    return record;
  }

  listConsents(user: AuthenticatedUser, entityId?: string) {
    const person = this.store.persons.find((row) => row.userId === user.id);
    if (!person) return [];
    return this.store.consents.filter(
      (row) => row.personId === person.id && (!entityId || row.entityId === entityId),
    );
  }

  currentConsents(user: AuthenticatedUser, entityId: string) {
    this.assertEntityAccess(user, entityId);
    const person = this.getOrCreatePerson(user);
    const purposes: ConsentPurpose[] = ['service', 'bureau', 'marketing', 'device_permissions'];
    return purposes.map((purpose) => {
      const latest = [...this.store.consents]
        .reverse()
        .find((row) => row.personId === person.id && row.entityId === entityId && row.purpose === purpose);
      return { purpose, granted: latest?.granted ?? false, noticeVersion: latest?.noticeVersion ?? null, updatedAt: latest?.createdAt ?? null };
    });
  }

  hasActiveConsent(user: AuthenticatedUser, entityId: string, purpose: ConsentPurpose): boolean {
    const person = this.store.persons.find((row) => row.userId === user.id);
    if (!person) return false;
    const latest = [...this.store.consents]
      .reverse()
      .find((row) => row.personId === person.id && row.entityId === entityId && row.purpose === purpose);
    return latest?.granted ?? false;
  }
}
