const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');
const { MongoClient } = require('mongodb');
const { WebSocketServer } = require('ws');
const { startMongo } = require('../config/mongo');
const StudentDAO = require('../dao/StudentDAO');

async function bootstrap() {
  const uri = await startMongo();
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('bbmo_01_23');
  const dao = new StudentDAO(db);

  await db.collection('students').createIndex({ group_name: 1 });
  await db.collection('students').createIndex({ name: 'text' });
  await db.collection('students').insertMany([
    { name: 'Maxim Gladkiy', group_name: '477', course: 2, grade: 4.8, created_at: new Date() },
    { name: 'Ivan Ivanov', group_name: '477', course: 2, grade: 4.5, created_at: new Date() },
    { name: 'Maria Petrova', group_name: '478', course: 3, grade: 4.2, created_at: new Date() }
  ]);

  const wss = new WebSocketServer({ port: 3001 });
  const cs = db.collection('students').watch();
  cs.on('change', (ev) => {
    console.log(`[CHANGE STREAM] ${ev.operationType}`);
    wss.clients.forEach(c => { if (c.readyState === 1) c.send(JSON.stringify({ event: ev.operationType, data: ev.fullDocument })); });
  });

  const cache = new Map();
  const metrics = { requests: 0, errors: 0 };
  const router = new Router({ prefix: '/api' });

  router.get('/students', async (ctx) => {
    const limit = ctx.query.limit || 10, offset = ctx.query.offset || 0, k = `${limit}:${offset}`;
    if (cache.has(k) && Date.now() < cache.get(k).exp) { ctx.body = cache.get(k).v; return; }
    const res = await dao.findAll({ limit, offset });
    cache.set(k, { v: res, exp: Date.now() + 60000 });
    ctx.body = res;
  });
  router.get('/students/stats', async (ctx) => { ctx.body = await dao.getStats(); });
  router.get('/students/search', async (ctx) => { const d = await dao.search(ctx.query.q || 'Ivan'); ctx.body = { found: d.length, data: d }; });
  router.get('/students/:id', async (ctx) => { ctx.body = await dao.findById(ctx.params.id); });
  router.post('/students', async (ctx) => { cache.clear(); ctx.status = 201; ctx.body = await dao.create(ctx.request.body); });
  router.put('/students/:id', async (ctx) => { cache.clear(); ctx.body = await dao.update(ctx.params.id, ctx.request.body); });
  router.delete('/students/:id', async (ctx) => { cache.clear(); ctx.body = { deleted: await dao.delete(ctx.params.id) }; });
  router.post('/students/batch', async (ctx) => {
    const session = client.startSession();
    try {
      session.startTransaction();
      const r = await db.collection('students').insertMany(ctx.request.body, { session });
      await session.commitTransaction();
      cache.clear();
      ctx.status = 201; ctx.body = { inserted: r.insertedCount, transaction: 'committed' };
    } catch (e) { await session.abortTransaction(); ctx.status = 400; ctx.body = { error: e.message }; }
    finally { await session.endSession(); }
  });
  router.get('/metrics', (ctx) => { ctx.body = metrics; });

  const app = new Koa();
  app.use(async (ctx, next) => { metrics.requests++; try { await next(); } catch (e) { metrics.errors++; ctx.status = 500; ctx.body = { error: e.message }; } });
  app.use(bodyParser());
  app.use(router.routes()).use(router.allowedMethods());

  app.listen(3000, () => console.log('[INFO] MongoDB connected: bbmo_01_23 (rs0)\n[INFO] Change Stream & WebSocket (ws://localhost:3001) started\n[INFO] Koa server running at http://localhost:3000'));
}
bootstrap();