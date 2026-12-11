import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './app.module';

describe('HTTP integration (M16 sandbox)', () => {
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

  it('reports sandbox health without a database', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('sandbox');
    expect(res.body.database).toBe('not_configured');
  });

  it('rejects unauthenticated entity access', async () => {
    await request(app.getHttpServer()).get('/api/v1/entities').expect(401);
  });

  it('logs in the seeded admin and scopes entity access', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@example.com', password: 'Admin123!' })
      .expect(201);
    expect(login.body.accessToken).toBeTruthy();

    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(me.body.email).toBe('admin@example.com');

    const entities = await request(app.getHttpServer())
      .get('/api/v1/entities')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(Array.isArray(entities.body)).toBe(true);
    expect(entities.body.length).toBeGreaterThanOrEqual(1);
  });

  it('forbids borrower tokens from staff entity reads', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'borrower@example.com', password: 'Borrower123!' })
      .expect(201);
    await request(app.getHttpServer())
      .get('/api/v1/entities')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(403);
  });

  it('completes the sandbox OTP sign-in over HTTP', async () => {
    const otp = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ mobile: '+639170000999' })
      .expect(201);
    expect(otp.body.sandboxCode).toMatch(/^\d{6}$/);

    const verified = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ mobile: '+639170000999', code: otp.body.sandboxCode })
      .expect(201);
    expect(verified.body.accessToken).toBeTruthy();
    expect(verified.body.user.mobile).toBe('+639170000999');
  });

  it('runs the borrower journey: apply → affordability → disclosure → approval → book → pay', async () => {
    const server = app.getHttpServer();
    const login = (email: string, password: string) =>
      request(server).post('/api/v1/auth/login').send({ email, password }).expect(201);
    const borrowerLogin = await login('borrower@example.com', 'Borrower123!');
    const officerLogin = await login('loan.officer@example.com', 'Loan123!');
    const adminLogin = await login('admin@example.com', 'Admin123!');
    const asBorrower = (req: request.Test) => req.set('Authorization', `Bearer ${borrowerLogin.body.accessToken}`);
    const asOfficer = (req: request.Test) => req.set('Authorization', `Bearer ${officerLogin.body.accessToken}`);
    const asAdmin = (req: request.Test) => req.set('Authorization', `Bearer ${adminLogin.body.accessToken}`);

    const draft = await asBorrower(request(server).post('/api/v1/applications').send({
      entityId: 'ent_sec_sample',
      productId: 'prod_salary_sec',
      amountPeso: 20000,
      months: 6,
      purpose: 'Journey test (SAMPLE)',
    })).expect(201);
    expect(draft.body.status).toBe('draft');

    await asBorrower(request(server).post(`/api/v1/applications/${draft.body.id}/affordability`).send({
      monthlyIncomePeso: 28000,
      existingDebtsPeso: 4000,
      livingExpensesPeso: 12000,
    })).expect(201);

    const submitted = await asBorrower(request(server).post(`/api/v1/applications/${draft.body.id}/submit`).send({})).expect(201);
    expect(submitted.body.status).toBe('submitted');
    expect(submitted.body.disclosureId).toBeTruthy();

    await asBorrower(request(server).post(`/api/v1/pricing/disclosures/${submitted.body.disclosureId}/acknowledge`).send({})).expect(201);
    await asOfficer(request(server).post(`/api/v1/applications/${draft.body.id}/offer`).send({})).expect(201);
    const approved = await asOfficer(request(server).post(`/api/v1/applications/${draft.body.id}/approve`).send({})).expect(201);
    expect(approved.body.status).toBe('approved');

    const booked = await asOfficer(request(server).post('/api/v1/loans/book').send({
      applicationId: draft.body.id,
      method: 'gcash',
      destinationMasked: 'GCash ···0142',
    })).expect(201);
    expect(booked.body.loan.status).toBe('pending_disbursement');

    await asAdmin(request(server).post(`/api/v1/loans/disbursements/${booked.body.disbursement.id}/confirm`).send({})).expect(201);

    const loanId = booked.body.loan.id;
    const intent = await asBorrower(request(server).post('/api/v1/payments/intents').send({
      loanAccountId: loanId,
      amountPeso: 3766.66,
      channel: 'gcash',
      idempotencyKey: 'journey-key-0001',
    })).expect(201);

    const checkout = await asBorrower(request(server).post(`/api/v1/payments/${intent.body.id}/checkout-session`).send({})).expect(201);
    expect(checkout.body.checkoutUrl).toContain('sandbox.paymongo.example');

    const paid = await asOfficer(request(server).post('/api/v1/payments/webhooks/simulated').send({
      providerRef: intent.body.providerRef,
      providerStatus: 'success',
      amountPeso: 3766.66,
    })).expect(201);
    expect(paid.body.status).toBe('successful');

    const notifs = await asBorrower(request(server).get('/api/v1/notifications')).expect(200);
    const types = (notifs.body as Array<{ type: string }>).map((n) => n.type);
    expect(types).toEqual(expect.arrayContaining(['application_submitted', 'application_approved', 'loan_disbursed', 'payment_received']));
  });

  it('signs staff in with a username and rejects unauthorized user administration', async () => {
    const server = app.getHttpServer();
    const admin = await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'admin', password: 'Admin123!' }).expect(201);
    expect(admin.body.user.username).toBe('admin');

    const borrower = await request(server).post('/api/v1/auth/login').send({ email: 'borrower@example.com', password: 'Borrower123!' }).expect(201);
    await request(server)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${borrower.body.accessToken}`)
      .expect(403);

    await request(server)
      .post(`/api/v1/admin/users/${admin.body.user.id}/status`)
      .set('Authorization', `Bearer ${admin.body.accessToken}`)
      .send({ status: 'suspended' })
      .expect(400);
  });

  it('creates an employee over HTTP, enforces unique usernames and blocks deactivated sign-in', async () => {
    const server = app.getHttpServer();
    const admin = await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'admin', password: 'Admin123!' }).expect(201);
    const auth = { Authorization: `Bearer ${admin.body.accessToken}` };

    const options = await request(server).get('/api/v1/admin/users/options').set(auth).expect(200);
    expect(options.body.roles.map((role: { code: string }) => role.code)).not.toContain('borrower');
    expect(options.body.entities[0].id).toBe('ent_sec_sample');

    const payload = {
      username: 'http.employee',
      password: 'EmployeePass123!',
      firstName: 'Http',
      lastName: 'Employee',
      email: 'http.employee@example.com',
      employeeNo: 'EMP-HTTP-1',
      entityId: 'ent_sec_sample',
      roleCode: 'loan_officer',
      department: 'Credit',
      jobTitle: 'Loan Officer',
    };
    const created = await request(server).post('/api/v1/admin/users').set(auth).send(payload).expect(201);
    expect(created.body.username).toBe('http.employee');
    expect(created.body.mustChangePassword).toBe(true);

    await request(server).post('/api/v1/admin/users').set(auth).send({ ...payload, email: 'other.http@example.com' }).expect(409);

    const login = await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'HTTP.EMPLOYEE', password: payload.password }).expect(201);
    expect(login.body.user.roles).toContain('loan_officer');

    await request(server).post(`/api/v1/admin/users/${created.body.id}/status`).set(auth).send({ status: 'deactivated' }).expect(201);
    await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'http.employee', password: payload.password }).expect(403);
    // The access token issued before deactivation must also stop working.
    await request(server).get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(401);
  });

  it('issues a single-use password reset over HTTP', async () => {
    const server = app.getHttpServer();
    const admin = await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'admin', password: 'Admin123!' }).expect(201);
    const auth = { Authorization: `Bearer ${admin.body.accessToken}` };
    const created = await request(server).post('/api/v1/admin/users').set(auth).send({
      username: 'reset.employee',
      password: 'ResetEmployee123!',
      firstName: 'Reset',
      lastName: 'Employee',
      email: 'reset.employee@example.com',
      entityId: 'ent_sec_sample',
      roleCode: 'loan_officer',
    }).expect(201);

    const forgot = await request(server).post('/api/v1/auth/password/forgot').send({ email: 'reset.employee@example.com' }).expect(201);
    expect(forgot.body.resetToken).toBeTruthy();
    await request(server).post('/api/v1/auth/password/reset').send({ token: forgot.body.resetToken, newPassword: 'ReplacedEmployee123!' }).expect(201);
    await request(server).post('/api/v1/auth/password/reset').send({ token: forgot.body.resetToken, newPassword: 'ReplacedAgain123!' }).expect(400);
    await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'reset.employee', password: 'ReplacedEmployee123!' }).expect(201);
    await request(server).post('/api/v1/auth/login').send({ usernameOrEmail: 'reset.employee', password: 'ResetEmployee123!' }).expect(401);

    const sessions = await request(server).get(`/api/v1/admin/users/${created.body.id}/sessions`).set(auth).expect(200);
    expect(Array.isArray(sessions.body)).toBe(true);
    const history = await request(server).get(`/api/v1/admin/users/${created.body.id}/login-history`).set(auth).expect(200);
    expect(JSON.stringify(history.body)).not.toContain('ReplacedEmployee123!');
  });

  it('captures request id and IP on audit records', async () => {
    const server = app.getHttpServer();
    const login = await request(server)
      .post('/api/v1/auth/login')
      .set('x-request-id', 'req-test-0001')
      .send({ usernameOrEmail: 'admin', password: 'Admin123!' })
      .expect(201);
    const logs = await request(server)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    const entry = (logs.body as Array<{ action: string; requestId?: string; ipAddress?: string }>).find((row) => row.action === 'auth.login' && row.requestId === 'req-test-0001');
    expect(entry).toBeTruthy();
    expect(entry?.ipAddress).toBeTruthy();
  });
});
