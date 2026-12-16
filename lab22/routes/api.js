const Router = require('@koa/router'), pool = require('../config/db');
const router = new Router({ prefix: '/api' });
const cache = new Map(), stats = { queries: 0, errors: 0, hits: 0, misses: 0 };

router.get('/students', async (ctx) => {
  const limit = Number(ctx.query.limit || 10), offset = Number(ctx.query.offset || 0), k = `${limit}:${offset}`;
  if (cache.has(k) && Date.now() < cache.get(k).exp) { stats.hits++; ctx.body = cache.get(k).v; return; }
  stats.misses++; stats.queries += 2;
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students');
  const [data] = await pool.query('SELECT * FROM students LIMIT ? OFFSET ?', [limit, offset]);
  const res = { data, pagination: { total, limit, offset, pages: Math.ceil(total / limit) } };
  cache.set(k, { v: res, exp: Date.now() + 60000 });
  ctx.body = res;
});
router.post('/students/batch', async (ctx) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const s of ctx.request.body) await conn.query('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', [s.name, s.group_name, s.course, s.grade ?? null]);
    await conn.commit(); cache.clear(); ctx.status = 201; ctx.body = { created: ctx.request.body.length, transaction: 'committed' };
  } catch (e) { await conn.rollback(); stats.errors++; ctx.status = 400; ctx.body = { error: e.message }; } finally { conn.release(); }
});
router.get('/students/stats', async (ctx) => { stats.queries++; const [[s]] = await pool.query('SELECT COUNT(*) AS total, ROUND(AVG(grade), 2) AS averageGrade FROM students'); ctx.body = s; });
router.get('/groups', async (ctx) => { const [r] = await pool.query('SELECT * FROM student_groups'); ctx.body = r; });
router.get('/cache/stats', (ctx) => { ctx.body = { hits: stats.hits, misses: stats.misses }; });
router.get('/metrics', (ctx) => { ctx.body = stats; });
module.exports = router;