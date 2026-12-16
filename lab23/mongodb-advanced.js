const { MongoClient } = require('mongodb');
const { startMongo, stopMongo } = require('./config/mongo');

async function run() {
  const uri = await startMongo();
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('bbmo_01_23');
  const students = db.collection('students');
  const groups = db.collection('groups');

  await groups.insertMany([{ name: '477', curator: 'Ivanov I.I.' }, { name: '478', curator: 'Petrov P.P.' }]);
  const bulk = Array.from({ length: 20000 }, (_, i) => ({
    name: i % 100 === 0 ? 'Ivan Student_' + i : 'Student_' + i,
    email: `user${i}@edu.ru`,
    group_name: i % 2 === 0 ? '477' : '478',
    course: (i % 4) + 1,
    grade: Number((2.5 + (i % 26) / 10).toFixed(1))
  }));
  await students.insertMany(bulk);

  console.log('=== Cursors ===');
  const t0 = Date.now();
  let count = 0;
  const cursor = students.find({}).batchSize(1000);
  for await (const doc of cursor) { count++; }
  console.log(`for await iteration: ${count} docs in ${((Date.now() - t0) / 1000).toFixed(2)}s | Peak RAM: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB`);

  console.log('\n=== Aggregations ===');
  const avgByGroup = await students.aggregate([{ $group: { _id: '$group_name', avgGrade: { $avg: '$grade' } } }]).toArray();
  console.log('Avg grade by group:', avgByGroup.map(g => `${g._id}: ${g.avgGrade.toFixed(2)}`).join(', '));
  const byCourse = await students.aggregate([{ $group: { _id: '$course', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray();
  console.log('Count by course:', byCourse.map(c => `Course ${c._id}: ${c.count}`).join(', '));
  const joined = await students.aggregate([
    { $match: { group_name: '477' } },
    { $limit: 1 },
    { $lookup: { from: 'groups', localField: 'group_name', foreignField: 'name', as: 'groupInfo' } },
    { $project: { _id: 0, name: 1, group_name: 1, curator: { $arrayElemAt: ['$groupInfo.curator', 0] } } }
  ]).toArray();
  console.log('$lookup (JOIN with groups):', joined[0]);

  console.log('\n=== Indexes & explain() ===');
  const expNoIdx = await students.find({ group_name: '477', grade: { $gt: 4.5 } }).explain('executionStats');
  console.log(`explain() WITHOUT index: time=${expNoIdx.executionStats.executionTimeMillis}ms, docsExamined=${expNoIdx.executionStats.totalDocsExamined}`);

  await students.createIndex({ group_name: 1 });
  await students.createIndex({ group_name: 1, grade: -1 });
  await students.createIndex({ email: 1 }, { unique: true });
  console.log('Created indexes: group_name_1, group_name_1_grade_-1, email_1');

  const expIdx = await students.find({ group_name: '477', grade: { $gt: 4.5 } }).explain('executionStats');
  console.log(`explain() WITH index: time=${expIdx.executionStats.executionTimeMillis}ms, docsExamined=${expIdx.executionStats.totalDocsExamined}`);

  console.log('\n=== Text Search ===');
  await students.createIndex({ name: 'text' });
  const textRes = await students.find({ $text: { $search: 'Ivan' } }, { projection: { score: { $meta: 'textScore' }, name: 1, _id: 0 } }).sort({ score: { $meta: 'textScore' } }).toArray();
  console.log(`Text search "Ivan": found ${textRes.length} docs | Top-1:`, textRes[0]);

  await client.close();
  await stopMongo();
}
run();