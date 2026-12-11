import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { StoreService } from '../store/store.service';

describe('Employee RBAC and multi-level approval workflow (SAMPLE)', () => {
  let app: INestApplication;
  let store: StoreService;

  const login = async (username: string, password = 'Demo123!') => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ usernameOrEmail: username, password })
      .expect(201);
    return res.body.accessToken as string;
  };
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const post = (path: string, token: string, body: unknown = {}) =>
    request(app.getHttpServer()).post(`/api/v1${path}`).set(auth(token)).send(body as object);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    store = app.get(StoreService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists the ten SAMPLE demo accounts for the developer switcher', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/access/demo-users').expect(200);
    const usernames = res.body.map((row: { username: string }) => row.username);
    for (const username of [
      'superadmin',
      'sysadmin',
      'branchmanager',
      'loanofficer',
      'investigator',
      'analyst',
      'seniorapprover',
      'cashier',
      'collector',
      'auditor',
    ]) {
      expect(usernames).toContain(username);
    }
    expect(res.body.every((row: { demoPassword: string }) => row.demoPassword === 'Demo123!')).toBe(true);
  });

  it('seeds the required cash and appliance applications at the expected stages', () => {
    const byRef = (reference: string) => store.workflowApplications.find((row) => row.reference === reference);
    expect(byRef('CL-2026-001')).toMatchObject({ borrowerName: 'Pancho Madlangtuta', amountPeso: '20000.00', status: 'pending_investigation' });
    expect(byRef('CL-2026-002')).toMatchObject({ borrowerName: 'Maria Cruz', amountPeso: '50000.00', status: 'pending_manager' });
    expect(byRef('CL-2026-003')).toMatchObject({ borrowerName: 'Juan Uno', amountPeso: '80000.00', status: 'pending_final' });
    expect(byRef('AF-2026-001')).toMatchObject({ borrowerName: 'Ana Marie Ross', amountPeso: '28000.00', status: 'pending_evaluation' });
    expect(byRef('AF-2026-002')).toMatchObject({ borrowerName: 'Angela White', amountPeso: '36000.00', status: 'pending_release' });
    expect(byRef('AF-2026-003')).toMatchObject({ borrowerName: 'Sophie Locke', amountPeso: '14400.00', status: 'pending_manager' });
  });

  it('enforces route-level permissions from the visible matrix', async () => {
    const officer = await login('loanofficer');
    await post('/workflow/applications/CL-2026-003/manager-decision', officer, {
      action: 'approve',
      comments: 'Trying to approve without authority',
    }).expect(403);
  });

  it('blocks stage skipping and limit bypass, then completes the full cash workflow', async () => {
    const officer = await login('loanofficer');
    const investigator = await login('investigator');
    const analyst = await login('analyst');
    const manager = await login('branchmanager');
    const senior = await login('seniorapprover');
    const cashier = await login('cashier');
    const auditor = await login('auditor');

    const created = await post('/workflow/applications', officer, {
      kind: 'cash',
      borrowerName: 'Workflow Tester',
      borrowerMobile: '+639171000099',
      amountPeso: 80000,
      months: 12,
      purpose: 'Workflow verification (SAMPLE)',
    }).expect(201);
    const appId = created.body.application.id as string;
    expect(created.body.application.status).toBe('draft');

    await post(`/workflow/applications/${appId}/submit`, officer).expect(201);
    await post(`/workflow/applications/${appId}/investigate`, investigator, {
      decision: 'verified',
      comments: 'Identity, employment and income verified (SAMPLE).',
      riskScore: '2.2',
    }).expect(201);
    await post(`/workflow/applications/${appId}/recommend`, analyst, {
      decision: 'recommend',
      comments: 'Affordable at 12 months (SAMPLE).',
      monthlyCapacityPeso: '24000.00',
    }).expect(201);

    // Senior cannot skip the manager stage.
    await post(`/workflow/applications/${appId}/final-decision`, senior, {
      action: 'approve',
      comments: 'Skipping the manager',
    }).expect(403);

    // Manager cannot approve above the SAMPLE ₱50,000 authority.
    const overLimit = await post(`/workflow/applications/${appId}/manager-decision`, manager, {
      action: 'approve',
      comments: 'Approving above limit',
    }).expect(400);
    expect(overLimit.body.message).toContain('exceeds the Branch Manager authority');

    const endorsed = await post(`/workflow/applications/${appId}/manager-decision`, manager, {
      action: 'endorse',
      comments: 'Above branch authority; endorsed to the Senior Approver.',
    }).expect(201);
    expect(endorsed.body.application.status).toBe('pending_final');

    const approved = await post(`/workflow/applications/${appId}/final-decision`, senior, {
      action: 'approve',
      comments: 'Approved at final authority (SAMPLE).',
    }).expect(201);
    expect(approved.body.application.status).toBe('pending_disbursement');

    const disbursed = await post(`/workflow/applications/${appId}/disburse`, cashier, {
      method: 'gcash',
      destination: 'GCash ···0099',
    }).expect(201);
    expect(disbursed.body.application.status).toBe('active');

    const audit = await request(app.getHttpServer())
      .get('/api/v1/audit-logs?limit=500')
      .set(auth(auditor))
      .expect(200);
    const actions = audit.body.filter((row: { recordId?: string }) => row.recordId === appId).map((row: { action: string }) => row.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'workflow.created',
        'workflow.investigation_verified',
        'workflow.recommended',
        'workflow.endorsed',
        'workflow.final_approved',
        'workflow.disbursed',
      ]),
    );
  });

  it('prevents self-approval even when the actor holds the approval role', async () => {
    const managerToken = await login('branchmanager');
    const manager = store.users.find((row) => row.username === 'branchmanager')!;
    store.workflowApplications.push({
      id: 'wfa_self_approval_test',
      reference: 'CL-2026-900',
      entityId: 'ent_sec_sample',
      branchId: 'BR-MANILA',
      kind: 'cash',
      borrowerPersonId: 'person_maria_cruz',
      borrowerName: 'Self Approval Test',
      productName: 'Personal Cash Loan',
      items: [],
      amountPeso: '10000.00',
      months: 6,
      status: 'pending_manager',
      createdByUserId: manager.id,
      revision: 1,
      payments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await post('/workflow/applications/wfa_self_approval_test/manager-decision', managerToken, {
      action: 'approve',
      comments: 'Self approval attempt',
    }).expect(403);
  });

  it('requires a reason when rejecting and enforces the approval record', async () => {
    const manager = await login('branchmanager');
    await post('/workflow/applications/CL-2026-002/manager-decision', manager, { action: 'reject', comments: '' }).expect(400);
    const rejected = await post('/workflow/applications/CL-2026-002/manager-decision', manager, {
      action: 'reject',
      comments: 'Debt service ratio exceeds the SAMPLE policy ceiling.',
    }).expect(201);
    expect(rejected.body.application.status).toBe('rejected');
    expect(rejected.body.application.managerDecision.decision).toBe('decline');
  });

  it('blocks appliance release until approval and down payment are both present', async () => {
    const cashier = await login('cashier');
    const blocked = await post('/workflow/applications/AF-2026-002/release', cashier, { receivedBy: 'Angela White' }).expect(400);
    expect(blocked.body.message).toContain('confirmed down payment');

    await post('/workflow/applications/AF-2026-002/down-payment', cashier, {
      amountPeso: 9000,
      reference: 'DP-TEST-0002',
      method: 'gcash',
    }).expect(201);
    const released = await post('/workflow/applications/AF-2026-002/release', cashier, { receivedBy: 'Angela White' }).expect(201);
    expect(released.body.application.status).toBe('released');
    expect(released.body.application.downPaymentConfirmedAt).toBeTruthy();
  });

  it('blocks disbursement when no approval is recorded', async () => {
    const cashier = await login('cashier');
    store.workflowApplications.push({
      id: 'wfa_no_approval_test',
      reference: 'CL-2026-901',
      entityId: 'ent_sec_sample',
      branchId: 'BR-MANILA',
      kind: 'cash',
      borrowerPersonId: 'person_maria_cruz',
      borrowerName: 'No Approval Test',
      productName: 'Personal Cash Loan',
      items: [],
      amountPeso: '10000.00',
      months: 6,
      status: 'pending_disbursement',
      createdByUserId: 'user_demo_loanofficer',
      revision: 1,
      payments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const res = await post('/workflow/applications/wfa_no_approval_test/disburse', cashier, {
      method: 'cash',
      destination: 'Branch cash',
    }).expect(400);
    expect(res.body.message).toContain('requires completed approval');
  });

  it('applies matrix changes to backend enforcement immediately', async () => {
    const sysadmin = await login('sysadmin');
    const matrix = await request(app.getHttpServer()).get('/api/v1/access/matrix').set(auth(sysadmin)).expect(200);
    const officer = matrix.body.rows.find((cell: { roleCode: string }) => cell.roleCode === 'loan_officer');
    expect(officer).toBeTruthy();

    await request(app.getHttpServer())
      .put(`/api/v1/access/matrix/${officer.roleId}`)
      .set(auth(sysadmin))
      .send({ moduleKey: 'applications', level: 'view', scope: 'own' })
      .expect(200);

    const token = await login('loanofficer');
    await post('/workflow/applications', token, {
      kind: 'cash',
      borrowerName: 'Matrix Test',
      amountPeso: 10000,
      months: 6,
    }).expect(403);

    await request(app.getHttpServer())
      .put(`/api/v1/access/matrix/${officer.roleId}`)
      .set(auth(sysadmin))
      .send({ moduleKey: 'applications', level: 'edit', scope: 'own' })
      .expect(200);
    await post('/workflow/applications', token, {
      kind: 'cash',
      borrowerName: 'Matrix Test Restored',
      amountPeso: 10000,
      months: 6,
    }).expect(201);
  });

  it('returns role-specific overview and pending queues', async () => {
    const analyst = await login('analyst');
    const overview = await request(app.getHttpServer())
      .get('/api/v1/workflow/overview')
      .set(auth(analyst))
      .expect(200);
    expect(overview.body.user.roles).toContain('credit_analyst');
    expect(overview.body.queues.map((queue: { key: string }) => queue.key)).toEqual(expect.arrayContaining(['evaluation']));

    const manager = await login('branchmanager');
    const pending = await request(app.getHttpServer())
      .get('/api/v1/workflow/pending')
      .set(auth(manager))
      .expect(200);
    expect(pending.body.map((queue: { key: string }) => queue.key)).toEqual(expect.arrayContaining(['manager']));
  });
});
