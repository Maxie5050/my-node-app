require('dotenv').config();
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const swaggerJsdoc = require('swagger-jsdoc');
const { connectDB } = require('./db');
const UserService = require('../services/userService');
const { errorMiddleware, loggerMiddleware, rateLimiter, metrics } = require('../middleware');
const userRoutes = require('../routes/users');

const spec = swaggerJsdoc({
  definition: { openapi: '3.0.0', info: { title: 'Lab 24 Users REST API (Group 477)', version: '1.0.0' } },
  apis: ['./routes/*.js']
});

async function createApp() {
  const { db } = await connectDB();
  const count = await db.collection('users').countDocuments();
  if (count === 0) {
    await UserService.register(db, { name: 'Maxim Gladkiy', email: 'maxim@edu.ru', password: 'secret123', group_name: '477', age: 20, course: 2, role: 'admin' });
    await UserService.register(db, { name: 'Ivan Ivanov', email: 'ivan@edu.ru', password: 'secret123', group_name: '477', age: 19, course: 2, role: 'user' });
    await UserService.register(db, { name: 'Maria Petrova', email: 'maria@edu.ru', password: 'secret123', group_name: '478', age: 21, course: 3, role: 'user' });
  }

  const app = new Koa();
  app.use(errorMiddleware);
  app.use(loggerMiddleware);
  app.use(rateLimiter);
  app.use(bodyParser());
  app.use(async (ctx, next) => { ctx.db = db; await next(); });

  app.use(async (ctx, next) => {
    if (ctx.path === '/health') {
      ctx.body = { status: 'ok', uptime: Math.round(process.uptime()), db: 'connected', group: '477' };
      return;
    }
    if (ctx.path === '/metrics') {
      ctx.set('Content-Type', 'text/plain');
      ctx.body = `# HELP http_requests_total Total HTTP requests\n# TYPE http_requests_total counter\nhttp_requests_total ${metrics.requests}\nhttp_errors_total ${metrics.errors}`;
      return;
    }
    if (ctx.path === '/api-docs') {
      ctx.type = 'html';
      ctx.body = `<!DOCTYPE html><html><head><title>Swagger UI</title><link rel="stylesheet" href="https://unpkg.com"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com"></script><script>SwaggerUIBundle({ spec: ${JSON.stringify(spec)}, dom_id: '#swagger-ui' });</script></body></html>`;
      return;
    }
    await next();
  });

  app.use(userRoutes.routes()).use(userRoutes.allowedMethods());
  return app;
}

if (require.main === module) {
  createApp().then(app => {
    const port = process.env.PORT || 3000;
    app.listen(port, () => console.log(`[INFO] MongoDB connected: bbmo_01_23\n[INFO] Koa server running at http://localhost:${port}\n[INFO] Swagger UI: http://localhost:${port}/api-docs`));
  });
}

module.exports = createApp;