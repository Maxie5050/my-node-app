const Router = require('@koa/router');
const Joi = require('joi');
const User = require('../models/user');
const UserService = require('../services/userService');
const { validate, authMiddleware, requireRole } = require('../middleware');

const router = new Router({ prefix: '/api' });

const userSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).optional(),
  group_name: Joi.string().pattern(/^(BBMO-\d{2}-\d{2}|\d{3})$/).required(),
  age: Joi.number().integer().min(16).max(100).optional(),
  course: Joi.number().integer().min(1).max(4).optional(),
  role: Joi.string().valid('user', 'admin', 'moderator').optional()
});

const querySchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  group_name: Joi.string().optional(),
  course: Joi.number().integer().optional(),
  age_min: Joi.number().integer().optional(),
  age_max: Joi.number().integer().optional(),
  sort: Joi.string().optional(),
  search: Joi.string().optional()
});

/**
 * @openapi
 * /api/users:
 *   get:
 *     summary: Get paginated list of users with filters and sorting
 *     responses:
 *       200:
 *         description: List of users
 */
router.get('/users', validate(querySchema, 'query'), async (ctx) => {
  ctx.body = await User.findAll(ctx.db, ctx.validatedQuery);
});

router.get('/users/stats', async (ctx) => {
  ctx.body = await User.getStats(ctx.db);
});

router.get('/users/search', async (ctx) => {
  const res = await User.findAll(ctx.db, { search: ctx.query.q || 'Ivan' });
  ctx.body = { found: res.data.length, data: res.data };
});

router.get('/users/export', async (ctx) => {
  const { data } = await User.findAll(ctx.db, { limit: 100 });
  const csv = ['id,name,email,group_name,age,course', ...data.map(u => `${u._id},${u.name},${u.email},${u.group_name},${u.age || ''},${u.course || ''}`)].join('\n');
  ctx.set('Content-Type', 'text/csv');
  ctx.body = csv;
});

router.get('/users/:id', async (ctx) => {
  const u = await User.findById(ctx.db, ctx.params.id);
  if (!u) ctx.throw(404, 'User not found');
  ctx.body = { data: u };
});

router.post('/users', validate(userSchema), async (ctx) => {
  const { user } = await UserService.register(ctx.db, ctx.request.body);
  ctx.status = 201;
  ctx.body = { data: user };
});

router.put('/users/:id', authMiddleware, async (ctx) => {
  const u = await User.update(ctx.db, ctx.params.id, ctx.request.body);
  if (!u) ctx.throw(404, 'User not found');
  ctx.body = { data: u };
});

router.delete('/users/:id', authMiddleware, async (ctx) => {
  if (ctx.user.role !== 'admin' && ctx.user.userId !== ctx.params.id) ctx.throw(403, 'Forbidden');
  const ok = await User.delete(ctx.db, ctx.params.id);
  if (!ok) ctx.throw(404, 'User not found');
  ctx.body = { deleted: true };
});

router.get('/admin/users', authMiddleware, requireRole('admin'), async (ctx) => {
  ctx.body = await User.findAll(ctx.db, { limit: 100 });
});

router.post('/auth/register', validate(userSchema), async (ctx) => {
  const res = await UserService.register(ctx.db, ctx.request.body);
  ctx.status = 201;
  ctx.body = { data: res.user, accessToken: res.accessToken, refreshToken: res.refreshToken };
});

router.post('/auth/login', async (ctx) => {
  const { email, password } = ctx.request.body;
  ctx.body = await UserService.login(ctx.db, email, password);
});

router.post('/auth/refresh', (ctx) => {
  ctx.body = UserService.refresh(ctx.request.body.refreshToken);
});

module.exports = router;