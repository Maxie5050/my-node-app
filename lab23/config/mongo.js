const { MongoMemoryReplSet } = require('mongodb-memory-server');

let replSet = null;
async function startMongo() {
  if (!replSet) {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, name: 'rs0' } });
  }
  return replSet.getUri('bbmo_01_23');
}
async function stopMongo() {
  if (replSet) await replSet.stop();
}
module.exports = { startMongo, stopMongo };