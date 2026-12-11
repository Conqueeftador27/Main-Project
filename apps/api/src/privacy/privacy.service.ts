import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/authenticated-user';
import { AuditService } from '../audit/audit.service';
import { BreachIncidentRecord, PrivacyRequestRecord, StoreService } from '../store/store.service';
import { IdentityService } from '../identity/identity.service';
import { CreateBreachDto, CreatePrivacyRequestDto } from '../identity/dto';

const PRIVACY_REQUEST_SLA_DAYS = 15; // placeholder timer — counsel sets the real IRR period (REG-D10)
const BREACH_TEMPLATE: Array<{ key: string; label: string }> = [
  { key: 'scope_determined', label: 'Breach contained and scope determined' },
  { key: 'npc_notified', label: 'NPC notified via PDBNF (within 72 hours)' },
  { key: 'subjects_notified', label: 'Affected data subjects notified individually' },
  { key: 'full_report_submitted', label: 'Full report submitted to the NPC' },
  { key: 'asir_updated', label: 'Annual Security Incident Report updated' },
];

@Injectable()
export class PrivacyService {
  constructor(
    private readonly store: StoreService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
  ) {}

  private assertScope(user: AuthenticatedUser, entityId: string): void {
    this.identity.assertEntityAccess(user, entityId);
  }

  createRequest(user: AuthenticatedUser, dto: CreatePrivacyRequestDto): PrivacyRequestRecord {
    this.assertScope(user, dto.entityId);
    const person = this.identity.getOrCreatePerson(user);
    const now = new Date();
    const record: PrivacyRequestRecord = {
      id: this.store.nextId('privreq'),
      entityId: dto.entityId,
      personId: person.id,
      requesterUserId: user.id,
      type: dto.type,
      status: 'received',
      message: dto.message,
      receivedAt: now,
      dueAt: new Date(now.getTime() + PRIVACY_REQUEST_SLA_DAYS * 24 * 60 * 60 * 1000),
    };
    this.store.privacyRequests.push(record);
    this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      entityId: dto.entityId,
      action: 'privacy.request_created',
      recordType: 'privacy_request',
      recordId: record.id,
      metadata: { type: dto.type },
    });
    return record;
  }

  listMine(user: AuthenticatedUser): PrivacyRequestRecord[] {
    const person = this.store.persons.find((row) => row.userId === user.id);
    if (!person) return [];
    return this.store.privacyRequests.filter((row) => row.personId === person.id);
  }

  listForStaff(user: AuthenticatedUser): PrivacyRequestRecord[] {
    return this.store.privacyRequests.filter((row) => user.entityIds.includes(row.entityId));
  }

  private getRequestOrThrow(id: string): PrivacyRequestRecord {
    const record = this.store.privacyRequests.find((row) => row.id === id);
    if (!record) throw new NotFoundException('Privacy request not found.');
    return record;
  }

  acknowledge(actor: AuthenticatedUser, id: string): PrivacyRequestRecord {
    const record = this.getRequestOrThrow(id);
    this.assertScope(actor, record.entityId);
    if (record.status !== 'received') throw new ConflictException('Request has already been acknowledged or closed.');
    record.status = 'acknowledged';
    record.acknowledgedAt = new Date();
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: record.entityId, action: 'privacy.request_acknowledged', recordType: 'privacy_request', recordId: record.id });
    return record;
  }

  complete(actor: AuthenticatedUser, id: string, outcomeNote?: string): PrivacyRequestRecord {
    const record = this.getRequestOrThrow(id);
    this.assertScope(actor, record.entityId);
    if (record.status === 'completed' || record.status === 'refused') throw new ConflictException('Request is already closed.');
    record.status = 'completed';
    record.outcomeNote = outcomeNote;
    record.completedAt = new Date();
    this.audit.record({ actorUserId: actor.id, actorLabel: actor.displayName, entityId: record.entityId, action: 'privacy.request_completed', recordType: 'privacy_request', recordId: record.id, metadata: { type: record.type } });
    return record;
  }

  private withClock(incident: BreachIncidentRecord) {
    const elapsedHours = Math.max(0, (Date.now() - incident.detectedAt.getTime()) / 3_600_000);
    const npcStep = incident.steps.find((s) => s.key === 'npc_notified');
    return {
      ...incident,
      elapsedHours: Math.round(elapsedHours * 10) / 10,
      notificationWindowHours: 72,
      notificationOverdue: !npcStep?.completedAt && elapsedHours > 72,
    };
  }

  createBreach(actor: AuthenticatedUser, dto: CreateBreachDto): BreachIncidentRecord {
    this.assertScope(actor, dto.entityId);
    const incident: BreachIncidentRecord = {
      id: this.store.nextId('breach'),
      entityId: dto.entityId,
      title: dto.title,
      summary: dto.summary,
      subjectsAffected: dto.subjectsAffected,
      detectedAt: new Date(),
      steps: BREACH_TEMPLATE.map((s) => ({ ...s })),
      createdByUserId: actor.id,
      createdAt: new Date(),
    };
    this.store.breachIncidents.push(incident);
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId: dto.entityId,
      action: 'privacy.breach_created',
      recordType: 'breach_incident',
      recordId: incident.id,
      metadata: { title: dto.title, subjectsAffected: dto.subjectsAffected },
    });
    return this.withClock(incident) as BreachIncidentRecord;
  }

  listBreaches(user: AuthenticatedUser) {
    return this.store.breachIncidents
      .filter((row) => user.entityIds.includes(row.entityId))
      .map((row) => this.withClock(row));
  }

  getBreach(user: AuthenticatedUser, id: string) {
    const incident = this.store.breachIncidents.find((row) => row.id === id);
    if (!incident) throw new NotFoundException('Breach incident not found.');
    if (!user.entityIds.includes(incident.entityId)) throw new ForbiddenException('User is not assigned to this entity.');
    return this.withClock(incident);
  }

  completeStep(actor: AuthenticatedUser, id: string, stepKey: string) {
    const incident = this.store.breachIncidents.find((row) => row.id === id);
    if (!incident) throw new NotFoundException('Breach incident not found.');
    this.assertScope(actor, incident.entityId);
    const step = incident.steps.find((s) => s.key === stepKey);
    if (!step) throw new NotFoundException('Breach step not found.');
    if (step.completedAt) throw new ConflictException('Step is already complete.');
    step.completedAt = new Date();
    this.audit.record({
      actorUserId: actor.id,
      actorLabel: actor.displayName,
      entityId: incident.entityId,
      action: 'privacy.breach_step_completed',
      recordType: 'breach_incident',
      recordId: incident.id,
      metadata: { stepKey },
    });
    return this.withClock(incident);
  }
}
