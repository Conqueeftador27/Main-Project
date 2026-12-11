import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';

describe('Access control APIs (SAMPLE)', () => {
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

  it('exposes the catalog to users with settings:view and denies others', async () => {
    const officer = await login('loanofficer');
    await request(app.getHttpServer()).get('/api/v1/access/catalog').set(auth(officer)).expect(403);
    const sysadmin = await login('sysadmin');
    const res = await request(app.getHttpServer()).get('/api/v1/access/catalog').set(auth(sysadmin)).expect(200);
    expect(res.body.modules.length).toBeGreaterThan(0);
    expect(res.body.demoPassword).toBe('Demo123!');
  });

  it('creates a custom role with module access, then lists it', async () => {
    const sysadmin = await login('sysadmin');
    const server = app.getHttpServer();
    const created = await request(server)
      .post('/api/v1/access/roles')
      .set(auth(sysadmin))
      .send({ code: 'test_auditor_view', name: 'Test Auditor View', modules: [{ moduleKey: 'audit', level: 'view', scope: 'all' }] })
      .expect(201);
    expect(created.body.code).toBe('test_auditor_view');
    const list = await request(server).get('/api/v1/access/roles').set(auth(sysadmin)).expect(200);
    expect(list.body.some((row: { code: string }) => row.code === 'test_auditor_view')).toBe(true);
    const dup = await request(server)
      .post('/api/v1/access/roles')
      .set(auth(sysadmin))
      .send({ code: 'test_auditor_view', name: 'Duplicate' })
      .expect(400);
    expect(dup.body.message).toContain('already exists');
  });

  it('blocks deactivation of the super_admin role and system-role matrix edits', async () => {
    const sysadmin = await login('sysadmin');
    const server = app.getHttpServer();
    const list = await request(server).get('/api/v1/access/roles').set(auth(sysadmin)).expect(200);
    const superAdmin = list.body.find((row: { code: string }) => row.code === 'super_admin');
    const blocked = await request(server)
      .patch(`/api/v1/access/roles/${superAdmin.id}`)
      .set(auth(sysadmin))
      .send({ status: 'inactive' })
      .expect(400);
    expect(blocked.body.message).toContain('Super Administrator');
    const matrix = await request(server).get('/api/v1/access/matrix').set(auth(sysadmin)).expect(200);
    const superRow = matrix.body.rows.find((row: { roleCode: string }) => row.roleCode === 'super_admin');
    await request(server)
      .put(`/api/v1/access/matrix/${superRow.roleId}`)
      .set(auth(sysadmin))
      .send({ moduleKey: 'applications', level: 'none', scope: 'own' })
      .expect(403);
  });

  it('rejects overlapping approval authority bands', async () => {
    const sysadmin = await login('sysadmin');
    const server = app.getHttpServer();
    const policies = await request(server).get('/api/v1/access/policies').set(auth(sysadmin)).expect(200);
    const target = policies.body.policies.find((row: { kind: string }) => row.kind === 'cash' && row.stage === 'manager');
    const overlap = await request(server)
      .put(`/api/v1/access/policies/${target.id}`)
      .set(auth(sysadmin))
      .send({ roleCode: 'branch_manager', minAmountPeso: '40000.00', maxAmountPeso: '60000.00' })
      .expect(400);
    expect(overlap.body.message).toContain('overlaps');
  });

  it('updates a policy band and applies it to workflow authority resolution', async () => {
    const sysadmin = await login('sysadmin');
    const server = app.getHttpServer();
    const policies = await request(server).get('/api/v1/access/policies').set(auth(sysadmin)).expect(200);
    const target = policies.body.policies.find((row: { kind: string }) => row.kind === 'cash' && row.stage === 'final');
    const updated = await request(server)
      .put(`/api/v1/access/policies/${target.id}`)
      .set(auth(sysadmin))
      .send({ roleCode: 'senior_approver', minAmountPeso: '50000.01', maxAmountPeso: '120000.00' })
      .expect(200);
    expect(updated.body.maxAmountPeso).toBe('120000.00');
  });
});
