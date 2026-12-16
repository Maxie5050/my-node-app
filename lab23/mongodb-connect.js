const { MongoClient } = require('mongodb');
const { startMongo, stopMongo } = require('./config/mongo');

async function run() {
  const uri = await startMongo();
  console.log('=== MongoDB Connection ===');
  const client = new MongoClient(uri, { heartbeatFrequencyMS: 1000 });
  client.on('serverHeartbeatSucceeded', (e) => console.log('[HEARTBEAT] Succeeded:', new Date().toISOString(), 'duration:', e.duration + 'ms'));
  client.on('serverHeartbeatFailed', (e) => console.log('[HEARTBEAT] Failed:', e.failure.message));

  await client.connect();
  const db = client.db('bbmo_01_23');
  await db.command({ ping: 1 });
  const build = await db.command({ buildInfo: 1 });
  console.log('Connected! MongoDB version:', build.version, '| DB: bbmo_01_23 | User: student');

  console.log('\n=== Server Info ===');
  const dbs = await db.admin().listDatabases();
  console.log('Databases:', dbs.databases.map(d => d.name).join(', '));
  const cols = await db.listCollections().toArray();
  console.log('Collections in bbmo_01_23:', cols.length ? cols : '(empty - lazy creation)');

  console.log('\n=== Heartbeat ===');
  await new Promise(r => setTimeout(r, 2200));
  console.log('Connection is stable');
  await client.close();
  console.log('Connection closed');

  console.log('\n=== Invalid URI Error Demo ===');
  try {
    const bad = new MongoClient('mongodb://baduser:badpass@localhost:27999/bbmo_01_23', { serverSelectionTimeoutMS: 500 });
    await bad.connect();
  } catch (e) { console.log('Connection Error:', e.message); }
  await stopMongo();
}
run();