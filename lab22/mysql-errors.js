require('dotenv').config();
const mysql = require('mysql2');
const mysqlPromise = require('mysql2/promise');
const cfg = { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, allowPublicKeyRetrieval: true };

async function run() {
  console.log('=== Error Categories Demo ===');
  const tests = [
    async () => { const c = await mysqlPromise.createConnection({ ...cfg, port: 9999, connectTimeout: 400 }); await c.end(); },
    async () => { const c = await mysqlPromise.createConnection({ ...cfg, password: 'bad' }); await c.end(); },
    async () => { const c = await mysqlPromise.createConnection(cfg); await c.query('SELECT * FRM students'); await c.end(); },
    async () => { const c = await mysqlPromise.createConnection(cfg); await c.query('INSERT INTO students (id, name, group_name, course) VALUES (2, "Dup", "477", 1)'); await c.end(); },
    async () => { const c = await mysqlPromise.createConnection(cfg); await c.query('INSERT INTO students (name, group_name, course) VALUES (NULL, "477", 1)'); await c.end(); }
  ];
  for (const t of tests) { try { await t(); } catch (e) { console.log('[' + e.code + ']', e.message); } }

  console.log('\n=== Pool Error Handling ===');
  let rawPool = mysql.createPool({ ...cfg, connectionLimit: 5 });
  rawPool.on('error', (err) => { console.log('[POOL ERROR]', err.code, '-> Recreating pool...'); rawPool.end(() => { rawPool = mysql.createPool({ ...cfg, connectionLimit: 5 }); }); });
  rawPool.emit('error', Object.assign(new Error('Connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' }));
  await new Promise(r => setTimeout(r, 100));

  console.log('\n=== Streaming 100,000 rows ===');
  const pool = mysqlPromise.createPool({ ...cfg, connectionLimit: 5 });
  await pool.query('DROP TABLE IF EXISTS big_data');
  await pool.query('CREATE TABLE big_data (id INT PRIMARY KEY AUTO_INCREMENT, payload VARCHAR(100)) ENGINE=InnoDB');
  const rows = Array.from({ length: 5000 }, (_, i) => ['Payload_' + i]);
  for (let b = 0; b < 20; b++) await pool.query('INSERT INTO big_data (payload) VALUES ?', [rows]);

  let streamed = 0, peak = 0;
  await new Promise((res, rej) => {
    const s = rawPool.query('SELECT * FROM big_data').stream();
    s.on('data', () => { streamed++; if (streamed % 50000 === 0) { peak = Math.max(peak, Math.round(process.memoryUsage().heapUsed / 1024 / 1024)); console.log('[STREAM] Received:', streamed, '(' + streamed / 1000 + '%)'); } });
    s.on('end', res); s.on('error', rej);
  });
  const [all] = await pool.query('SELECT * FROM big_data');
  console.log('Stream peak RAM:', peak, 'MB | SELECT all (' + all.length + ' rows): ~' + Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB\n');

  console.log('=== Transaction & Rollback ===');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Test1', '477', 1, 4.0]);
    await conn.query('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Test2', '477', 1, 4.1]);
    await conn.query('INSERT INTO students (id, name, group_name, course, grade) VALUES (?, ?, ?, ?, ?)', [2, 'Dup', '477', 1, 4.2]);
  } catch (e) { console.log('Transaction failed (' + e.code + ') -> Rollback executed'); await conn.rollback(); }
  finally { conn.release(); console.log('Connection released back to pool'); }
  await pool.end(); rawPool.end();
}
run();