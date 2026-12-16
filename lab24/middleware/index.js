const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'super_secret_key_477';
const metrics = { requests: 0, errors: 0 };
const rateMap = new Map();

async function errorMiddleware(ctx, next) {
  ctx.set('X-Group', process.env.GROUP_NAME || '477');
  ctx.set('X-Content-Type-Options', 'nosniff');
  ctx.set('X-Frame-Options', 'DENY');
  try {
    await next();
  } catch (err) {
    metrics.errors++;
    ctx.status = err.status || (err.code === 11000 ? 409 : 500);
    ctx.body = { error: err.message || 'Internal Server Error', status: ctx.status, details: err.details };
  }
}

async function loggerMiddleware(ctx, next) {
  metrics.requests++;
  const t0 = Date.now();
  await next();
  console.log(`[${new Date().toISOString()}] [${process.env.GROUP_NAME || '477'}] ${ctx.method} ${ctx.url} -> ${ctx.status} (${Date.now() - t0}ms)`);
}

function rateLimiter(ctx, next) {
  const ip = ctx.ip || 'local';
  const count = (rateMap.get(ip) || 0) + 1;
  rateMap.set(ip, count);
  if (count > 200) ctx.throw(429, 'Too Many Requests');
  return next();
}

function validate(schema, source = 'body') {
  return async (ctx, next) => {
    const target = source === 'query' ? ctx.query : ctx.request.body;
    const { error, value } = schema.validate(target, { abortEarly: false });
    if (error) {
      const details = error.details.map(d => ({ field: d.path.join('.'), message: d.message }));
      throw Object.assign(new Error('Validation failed'), { status: 400, details });
    }
    if (source === 'query') ctx.validatedQuery = value;
    else ctx.request.body = value;
    await next();
  };
}

async function authMiddleware(ctx, next) {
  const auth = ctx.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) ctx.throw(401, 'Unauthorized');
  try {
    ctx.user = jwt.verify(auth.slice(7), SECRET);
  } catch {
    ctx.throw(401, 'Invalid or expired token');
  }
  await next();
}

function requireRole(role) {
  return async (ctx, next) => {
    if (!ctx.user || ctx.user.role !== role) ctx.throw(403, `Forbidden: ${role} role required`);
    await next();
  };
}

module.exports = { errorMiddleware, loggerMiddleware, rateLimiter, validate, authMiddleware, requireRole, metrics };