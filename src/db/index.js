const { MongoClient, ObjectId } = require('mongodb');
const config = require('../config');

let client = null;
let db = null;

async function connect() {
  if (db) return db;
  client = new MongoClient(config.mongodbUri);
  await client.connect();
  db = client.db(config.mongodbDbName);
  return db;
}

function getDb() {
  if (!db) {
    const err = new Error('Service temporarily unavailable. Please try again later.');
    err.statusCode = 503;
    throw err;
  }
  return db;
}

async function isConnected() {
  try {
    if (!db) return false;
    await db.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

function getCollection(name) {
  return getDb().collection(name);
}

function toId(id) {
  if (id instanceof ObjectId) return id;
  if (typeof id === 'string' && ObjectId.isValid(id)) return new ObjectId(id);
  return null;
}

function toResponse(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  const out = { ...rest, id: _id.toString() };
  if (out.gym_id && out.gym_id.toString) out.gym_id = out.gym_id.toString();
  if (out.member_id && out.member_id.toString) out.member_id = out.member_id.toString();
  if (out.trainer_id && out.trainer_id.toString) out.trainer_id = out.trainer_id.toString();
  if (out.created_by && out.created_by.toString) out.created_by = out.created_by.toString();
  if (out.actor_id && out.actor_id.toString) out.actor_id = out.actor_id.toString();
  if (out.entity_id && out.entity_id.toString) out.entity_id = out.entity_id.toString();
  return out;
}

function toResponseMany(docs) {
  return docs.map(toResponse);
}

module.exports = {
  connect,
  getDb,
  getCollection,
  isConnected,
  ObjectId,
  toId,
  toResponse,
  toResponseMany,
};
