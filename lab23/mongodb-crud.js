const { MongoClient } = require('mongodb');
const { startMongo, stopMongo } = require('./config/mongo');

async function run() {
  const uri = await startMongo();
  const client = new MongoClient(uri);
  await client.connect();
  const students = client.db('bbmo_01_23').collection('students');
  await students.createIndex({ group_name: 1 });

  console.log('=== Collection students (group 477) ===\n--- INSERT ---');
  const r1 = await students.insertOne({ name: 'Maxim Gladkiy', group_name: '477', course: 2, grade: 4.5, created_at: new Date() });
  console.log('Inserted 1: insertedId =', r1.insertedId);

  const batch = [
    { name: 'Ivan Ivanov', group_name: '477', course: 2, grade: 4.2, created_at: new Date() },
    { name: 'Maria Petrova', group_name: '477', course: 2, grade: 3.8, created_at: new Date() },
    { name: 'Petr Sidorov', group_name: '477', course: 1, grade: 2.7, created_at: new Date() },
    { name: 'Anna Smirnova', group_name: '478', course: 3, grade: 4.9, created_at: new Date() }
  ];
  const rMany = await students.insertMany(batch);
  console.log('Inserted many:', rMany.insertedCount, 'docs, insertedIds =', rMany.insertedIds);

  console.log('\n--- SELECT (find) ---');
  const all = await students.find({}).toArray();
  console.log('All docs count:', all.length);
  const filtered = await students.find({ group_name: '477' }).sort({ grade: -1 }).limit(3).skip(0).toArray();
  console.log('Filtered (group 477, sorted by grade):', filtered.map(s => ({ name: s.name, grade: s.grade })));

  const proj = await students.find({}, { projection: { name: 1, grade: 1, _id: 0 } }).toArray();
  console.log('With projection (name, grade only):', proj);

  console.log('\n--- UPDATE ---');
  const u1 = await students.updateOne({ _id: r1.insertedId }, { $set: { grade: 4.8 } });
  console.log(`updateOne: matchedCount=${u1.matchedCount}, modifiedCount=${u1.modifiedCount}`);
  const uMany = await students.updateMany({ group_name: '477' }, { $inc: { course: 1 } });
  console.log(`updateMany (group=477, $inc course+1): matchedCount=${uMany.matchedCount}, modifiedCount=${uMany.modifiedCount}`);

  console.log('\n--- DELETE ---');
  const d1 = await students.deleteOne({ _id: r1.insertedId });
  console.log(`deleteOne: deletedCount=${d1.deletedCount}`);
  const dMany = await students.deleteMany({ grade: { $lt: 3 } });
  console.log(`deleteMany (grade < 3): deletedCount=${dMany.deletedCount}`);

  await client.close();
  await stopMongo();
}
run();