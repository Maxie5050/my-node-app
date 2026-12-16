const { MongoClient } = require('mongodb');
const { startMongo, stopMongo } = require('./config/mongo');

async function run() {
  const uri = await startMongo();
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('bbmo_01_23');
  const students = db.collection('students');

  console.log('=== Replica Set Status ===');
  const status = await db.admin().command({ replSetGetStatus: 1 });
  console.log('Replica Set:', status.set, '| Primary:', status.members[0].name);

  console.log('\n=== Change Streams ===');
  const cs = students.watch();
  cs.on('change', (c) => console.log(`[CHANGE] ${c.operationType}:`, c.fullDocument || c.documentKey));

  console.log('\n=== Transaction (Success) ===');
  const s1 = client.startSession();
  try {
    s1.startTransaction();
    await students.insertOne({ _id: 1, name: 'Ivan', group_name: '477', grade: 4.5 }, { session: s1 });
    await students.insertOne({ _id: 2, name: 'Maria', group_name: '477', grade: 4.0 }, { session: s1 });
    await students.updateOne({ _id: 1 }, { $set: { grade: 4.8 } }, { session: s1 });
    await s1.commitTransaction();
    console.log('[COMMIT] Transaction committed, data saved');
  } finally { await s1.endSession(); }

  console.log('\n=== Transaction (Rollback on Duplicate) ===');
  const s2 = client.startSession();
  try {
    s2.startTransaction();
    await students.insertOne({ _id: 3, name: 'Petr', group_name: '477', grade: 4.1 }, { session: s2 });
    await students.insertOne({ _id: 1, name: 'Duplicate', group_name: '477', grade: 3.0 }, { session: s2 });
    await s2.commitTransaction();
  } catch (e) {
    console.log('[ABORT] Duplicate error -> Transaction rolled back');
    await s2.abortTransaction();
  } finally { await s2.endSession(); }
  console.log('Docs count after rollback (Petr not saved):', await students.countDocuments());

  console.log('\n=== Read Preference ===');
  for (const rp of ['primary', 'primaryPreferred', 'nearest']) {
    const t = Date.now();
    await db.collection('students', { readPreference: rp }).find({}).toArray();
    console.log(`ReadPreference ${rp}: ${Date.now() - t} ms`);
  }

  await new Promise(r => setTimeout(r, 300));
  await cs.close();
  await client.close();
  await stopMongo();
}
run();