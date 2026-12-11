import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';

describe('Interactive demo environment (SAMPLE data across every module)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const login = async (username: string, password = 'Demo123!') => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ usernameOrEmail: username, password })
      .expect(201);
    return res.body.accessToken as string;
  };
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('serves a populated dashboard for the Foundation Admin across both entities', async () => {
    const token = await login('superadmin');
    const res = await request(app.getHttpServer()).get('/api/v1/demo/dashboard').set(auth(token)).expect(200);
    expect(res.body.sample).toBe(true);
    expect(res.body.kpis.totalApplications).toBeGreaterThan(10);
    expect(res.body.kpis.totalBorrowers).toBeGreaterThan(10);
    expect(res.body.kpis.totalCollectionsPeso).not.toBe('0.00');
    expect(res.body.charts.monthlyApplications).toHaveLength(6);
    expect(res.body.charts.statusDistribution.length).toBeGreaterThan(3);
    expect(res.body.recent.length).toBeGreaterThan(0);
    const coop = await request(app.getHttpServer()).get('/api/v1/demo/dashboard?entityId=ent_coop_sample').set(auth(token)).expect(200);
    expect(coop.body.kpis.totalApplications).toBeGreaterThan(0);
    expect(coop.body.kpis.totalApplications).toBeLessThan(res.body.kpis.totalApplications);
    await request(app.getHttpServer()).get('/api/v1/demo/dashboard?entityId=ent_unknown').set(auth(token)).expect(403);
  });

  it('lists borrowers and allows creating a new SAMPLE borrower', async () => {
    const token = await login('loanofficer');
    const list = await request(app.getHttpServer()).get('/api/v1/demo/borrowers').set(auth(token)).expect(200);
    expect(list.body.some((row: { name: string }) => row.name === 'Pancho Madlangtuta')).toBe(true);
    const created = await request(app.getHttpServer())
      .post('/api/v1/demo/borrowers')
      .set(auth(token))
      .send({ name: 'Demo New Borrower', mobile: '+639190000001', entityId: 'ent_sec_sample' })
      .expect(201);
    expect(created.body.legalName).toBe('Demo New Borrower');
  });

  it('runs the KYC workflow: verify a pending document and resubmit a rejected one', async () => {
    const kycToken = await login('kycofficer');
    const server = app.getHttpServer();
    const docs = await request(server).get('/api/v1/demo/kyc').set(auth(kycToken)).expect(200);
    const pending = docs.body.find((row: { status: string; borrowerName: string }) => row.status === 'pending' && row.borrowerName === 'Pancho Madlangtuta');
    expect(pending).toBeTruthy();
    const verified = await request(server)
      .post(`/api/v1/identity/documents/${pending.id}/review`)
      .set(auth(kycToken))
      .send({ decision: 'verify' })
      .expect(201);
    expect(verified.body.status).toBe('verified');
    const rejected = docs.body.find((row: { status: string }) => row.status === 'rejected');
    expect(rejected).toBeTruthy();
    const resubmitted = await request(server).post(`/api/v1/demo/kyc/${rejected.id}/resubmit`).set(auth(kycToken)).send({}).expect(201);
    expect(resubmitted.body.status).toBe('pending');
  });

  it('shows loan accounts with repayment schedules and payment receipts', async () => {
    const cashier = await login('cashier');
    const server = app.getHttpServer();
    const loans = await request(server).get('/api/v1/demo/loans').set(auth(cashier)).expect(200);
    const active = loans.body.find((row: { reference: string }) => row.reference === 'CL-2026-008');
    expect(active).toBeTruthy();
    expect(active.schedule.length).toBe(active.months);
    expect(active.schedule[0].status).toBe('paid');
    const payments = await request(server).get('/api/v1/demo/payments').set(auth(cashier)).expect(200);
    expect(payments.body.length).toBeGreaterThan(5);
    expect(payments.body.every((row: { receiptNo: string }) => row.receiptNo !== '—')).toBe(true);
  });

  it('blocks duplicate payment references and requires authorization + reason for reversal', async () => {
    const server = app.getHttpServer();
    const cashier = await login('cashier');
    const senior = await login('seniorapprover');
    const apps = await request(server).get('/api/v1/workflow/applications').set(auth(cashier)).expect(200);
    const active = apps.body.find((row: { reference: string }) => row.reference === 'CL-2026-008');

    const duplicate = await request(server)
      .post(`/api/v1/workflow/applications/${active.id}/payments`)
      .set(auth(cashier))
      .send({ kind: 'installment', amountPeso: 1000, reference: 'GCASH-INST-0001', method: 'gcash' })
      .expect(400);
    expect(duplicate.body.message).toContain('Duplicate payment reference');

    const detail = await request(server).get(`/api/v1/workflow/applications/${active.id}`).set(auth(senior)).expect(200);
    const payment = detail.body.application.payments.find((row: { status?: string }) => row.status !== 'reversed');
    expect(payment).toBeTruthy();
    await request(server)
      .post(`/api/v1/workflow/applications/${active.id}/payments/${payment.id}/reverse`)
      .set(auth(senior))
      .send({ reason: 'x' })
      .expect(400);
    const reversed = await request(server)
      .post(`/api/v1/workflow/applications/${active.id}/payments/${payment.id}/reverse`)
      .set(auth(senior))
      .send({ reason: 'Duplicate provider posting (SAMPLE).' })
      .expect(201);
    const reversedRow = reversed.body.application.payments.find((row: { id: string }) => row.id === payment.id);
    expect(reversedRow.status).toBe('reversed');
    expect(reversedRow.reversalReason).toBe('Duplicate provider posting (SAMPLE).');
    const audit = await request(server).get('/api/v1/audit-logs?limit=500').set(auth(senior)).expect(200);
    expect(audit.body.some((row: { action: string }) => row.action === 'workflow.payment_reversed')).toBe(true);
  });

  it('records collection attempts with promise-to-pay and escalation', async () => {
    const server = app.getHttpServer();
    const collector = await login('collector');
    const collections = await request(server).get('/api/v1/demo/collections').set(auth(collector)).expect(200);
    expect(collections.body.indicators.totalAccountsDue).toBeGreaterThan(0);
    const overdue = collections.body.accounts.find((row: { collectionStatus: string }) => row.collectionStatus === 'overdue' || row.collectionStatus === 'partially_paid');
    expect(overdue).toBeTruthy();
    const result = await request(server)
      .post(`/api/v1/workflow/applications/${overdue.applicationId}/collection-activities`)
      .set(auth(collector))
      .send({ channel: 'call', outcome: 'Borrower promised to pay next week.', promiseDate: '2026-12-20', promiseAmountPeso: '1500.00' })
      .expect(201);
    expect(result.body.application.collectionStatus).toBe('promise_to_pay');
    expect(result.body.application.promiseToPayDate).toBeTruthy();
    const escalated = await request(server)
      .post(`/api/v1/workflow/applications/${overdue.applicationId}/collection-activities`)
      .set(auth(collector))
      .send({ channel: 'visit', outcome: 'No answer at the address; escalating.', escalate: true })
      .expect(201);
    expect(escalated.body.application.collectionStatus).toBe('escalated');
    expect(escalated.body.collectionActivities.length).toBeGreaterThanOrEqual(3);
  });

  it('serves every report from the same demo records with filters', async () => {
    const auditor = await login('auditor');
    const server = app.getHttpServer();
    const catalog = await request(server).get('/api/v1/demo/reports').set(auth(auditor)).expect(200);
    expect(catalog.body.length).toBe(21);
    for (const entry of catalog.body as Array<{ key: string }>) {
      const report = await request(server).get(`/api/v1/demo/reports/${entry.key}`).set(auth(auditor)).expect(200);
      expect(Array.isArray(report.body.columns)).toBe(true);
      expect(Array.isArray(report.body.rows)).toBe(true);
    }
    const admin = await login('superadmin');
    const filtered = await request(server).get('/api/v1/demo/reports/loan-application-summary?entityId=ent_coop_sample').set(auth(admin)).expect(200);
    expect(filtered.body.rows.length).toBeGreaterThan(0);
    expect(filtered.body.rows.every((row: { reference: string }) => row.reference.includes('10'))).toBe(true);
  });

  it('updates SAMPLE settings with audit, and rejects unknown fields', async () => {
    const sysadmin = await login('sysadmin');
    const server = app.getHttpServer();
    const current = await request(server).get('/api/v1/demo/settings').set(auth(sysadmin)).expect(200);
    expect(current.body.settings.organization.tradeName).toBe('Marketplace Lending Portal');
    const updated = await request(server)
      .put('/api/v1/demo/settings/organization')
      .set(auth(sysadmin))
      .send({ values: { tradeName: 'Marketplace Lending Demo Portal' } })
      .expect(200);
    expect(updated.body.settings.organization.tradeName).toBe('Marketplace Lending Demo Portal');
    await request(server)
      .put('/api/v1/demo/settings/organization')
      .set(auth(sysadmin))
      .send({ values: { notAField: 'x' } })
      .expect(400);
    const audit = await request(server).get('/api/v1/audit-logs?limit=200').set(auth(sysadmin)).expect(200);
    expect(audit.body.some((row: { action: string }) => row.action === 'settings.demo_updated')).toBe(true);
  });

  it('resets the demo dataset only for demo administrators, restoring the original state', async () => {
    const server = app.getHttpServer();
    const manager = await login('branchmanager');
    await request(server).post('/api/v1/access/demo-reset').set(auth(manager)).send({ confirm: true }).expect(403);

    const sysadmin = await login('sysadmin');
    const reset = await request(server).post('/api/v1/access/demo-reset').set(auth(sysadmin)).send({ confirm: true }).expect(201);
    expect(reset.body.message).toContain('restored');
    const settings = await request(server).get('/api/v1/demo/settings').set(auth(sysadmin)).expect(200);
    expect(settings.body.settings.organization.tradeName).toBe('Marketplace Lending Portal');
    const dashboard = await request(server).get('/api/v1/demo/dashboard').set(auth(sysadmin)).expect(200);
    expect(dashboard.body.kpis.totalApplications).toBeGreaterThan(10);
    // the current session survives the reset (sessions are preserved)
    await request(server).get('/api/v1/auth/me').set(auth(sysadmin)).expect(200);
  });
});
