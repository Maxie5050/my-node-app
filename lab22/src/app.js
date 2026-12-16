require('dotenv').config();
const Koa = require('koa'), bodyParser = require('koa-bodyparser'), migrate = require('./migrate'), api = require('../routes/api');
async function start() {
  console.log('[INFO] ĐźŃĐ» MySQL ŃĐľĐ·Đ´Đ°Đ˝ (Đ»Đ¸ĐĽĐ¸Ń‚: 10)');
  await migrate('up');
  const app = new Koa();
  app.use(bodyParser()); app.use(api.routes()).use(api.allowedMethods());
  app.listen(process.env.PORT || 3000, () => console.log(`[INFO] Koa-ŃĐµŃ€Đ˛ĐµŃ€ Đ·Đ°ĐżŃŃ‰ĐµĐ˝ Đ˝Đ° ĐżĐľŃ€Ń‚Ń ${process.env.PORT || 3000}\n[INFO] Đ“Ń€ŃĐżĐżĐ°: ${process.env.GROUP_NAME}`));
}
start();