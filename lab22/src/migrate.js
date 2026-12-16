const fs = require('node:fs'), path = require('node:path'), pool = require('../config/db');
async function migrate(dir = 'up') {
  await pool.query('CREATE TABLE IF NOT EXISTS migrations (id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(100) UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  const files = fs.readdirSync(path.join(__dirname, '../migrations')).sort();
  if (dir === 'up') {
    let c = 0;
    for (const f of files) {
      const [r] = await pool.query('SELECT 1 FROM migrations WHERE name = ?', [f]);
      if (!r.length) { await pool.query(fs.readFileSync(path.join(__dirname, '../migrations', f), 'utf8')); await pool.query('INSERT INTO migrations (name) VALUES (?)', [f]); c++; }
    }
    console.log(`[INFO] ĐśĐ¸ĐłŃ€Đ°Ń†Đ¸Đ¸ ĐżŃ€Đ¸ĐĽĐµĐ˝ĐµĐ˝Ń‹: ${c}`);
  } else {
    const [r] = await pool.query('SELECT name FROM migrations ORDER BY id DESC LIMIT 1');
    if (r.length) { await pool.query('DELETE FROM migrations WHERE name = ?', [r[0].name]); console.log(`[ROLLBACK] ${r[0].name}`); }
  }
  if (require.main === module) await pool.end();
}
if (require.main === module) migrate(process.argv[2] || 'up');
module.exports = migrate;