const { MongoClient } = require('mongodb');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod = null, client = null, db = null;

async function connectDB() {
  if (db) return { client, db };
  mongod = await MongoMemoryServer.create();
  client = new MongoClient(mongod.getUri());
  await client.connect();
  db = client.db(process.env.DB_NAME || 'bbmo_01_23');
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ name: 'text', email: 'text' });
  return { client, db };
}

async function closeDB() {
  if (client) await client.close();
  if (mongod) await mongod.stop();
  client = null; db = null; mongod = null;
}

module.exports = { connectDB, closeDB };