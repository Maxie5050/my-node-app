const { test, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const createApp = require('../src/app');
const { closeDB } = require('../src/db');

let server;
test('Full E2E API Suite (CRUD, Validation, JWT Auth, Stats, CSV)', async (t) => {
  const app = await createApp();
  server = app.listen();

  await t.test('GET /health returns status ok', async () => {
    const res = await request(server).get('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
    assert.strictEqual(res.headers['x-group'], '477');
  });

  await t.test('GET /api/users returns paginated users', async () => {
    const res = await request(server).get('/api/users?page=1&limit=2&sort=-age');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 2);
  });

  await t.test('POST /api/users validation error returns 400', async () => {
    const res = await request(server).post('/api/users').send({ name: 'A', email: 'bad-email' });
    assert.strictEqual(res.status, 400);
  });

  await t.test('POST /api/auth/register + login + protected route + RBAC 403', async () => {
    const reg = await request(server).post('/api/auth/register').send({ name: 'Petr', email: 'petr@edu.ru', password: 'secret123', group_name: '477', age: 20 });
    assert.strictEqual(reg.status, 201);
    assert.ok(reg.body.accessToken);

    const unauth = await request(server).put('/api/users/' + reg.body.data._id).send({ age: 22 });
    assert.strictEqual(unauth.status, 401);

    const forbidden = await request(server).get('/api/admin/users').set('Authorization', 'Bearer ' + reg.body.accessToken);
    assert.strictEqual(forbidden.status, 403);
  });

  await t.test('GET /api/users/stats & /api/users/export CSV', async () => {
    const stats = await request(server).get('/api/users/stats');
    assert.strictEqual(stats.status, 200);
    assert.ok(stats.body.total >= 3);

    const csv = await request(server).get('/api/users/export');
    assert.strictEqual(csv.status, 200);
    assert.ok(csv.text.includes('Maxim Gladkiy'));
  });
});

after(async () => {
  if (server) server.close();
  await closeDB();
});