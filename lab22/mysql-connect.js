require('dotenv').config();
const mysql = require('mysql2/promise');
const cfg = { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, allowPublicKeyRetrieval: true };

async function run() {
  console.log('=== Single Connection ===');
  const conn = await mysql.createConnection(cfg);
  const [[info]] = await conn.query('SELECT VERSION() AS ver, DATABASE() AS db, USER() AS usr');
  console.log('MySQL Version:', info.ver, '| DB:', info.db, '| User:', info.usr);
  await conn.end();
  console.log('Connection closed\n\n=== Connection Pool ===');
  const pool = mysql.createPool({ ...cfg, connectionLimit: 10 });
  const [[pInfo]] = await pool.query('SELECT VERSION() AS ver, DATABASE() AS db');
  console.log('Pool created (limit: 10) | Version:', pInfo.ver, '| DB:', pInfo.db);
  await pool.end();
  try { await mysql.createConnection({ ...cfg, password: 'wrong' }); } catch (e) { console.log('Auth error [' + e.code + ']:', e.message); }
}
run();