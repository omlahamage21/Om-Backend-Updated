const { getCollection, toId, toResponseMany, toResponse } = require('../db');

async function listPublicPlans(req, res, next) {
  try {
    const plansCol = getCollection('plans');
    const docs = await plansCol
      .find({})
      .sort({ sort_order: 1, _id: 1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

async function listPlans(req, res, next) {
  try {
    const plansCol = getCollection('plans');
    const docs = await plansCol
      .find({})
      .sort({ sort_order: 1, _id: 1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

async function createPlan(req, res, next) {
  try {
    const plansCol = getCollection('plans');
    const body = req.body;
    const now = new Date();
    const { insertedId } = await plansCol.insertOne({
      ...body,
      created_at: now,
      updated_at: now,
    });
    const doc = await plansCol.findOne({ _id: insertedId });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function updatePlan(req, res, next) {
  try {
    const { id } = req.params;
    const pid = toId(id);
    if (!pid) return res.status(404).json({ detail: 'Plan not found' });

    const plansCol = getCollection('plans');
    const existing = await plansCol.findOne({ _id: pid });
    if (!existing) return res.status(404).json({ detail: 'Plan not found' });

    const update = { ...req.body, updated_at: new Date() };
    await plansCol.updateOne({ _id: pid }, { $set: update });
    const doc = await plansCol.findOne({ _id: pid });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deletePlan(req, res, next) {
  try {
    const { id } = req.params;
    const pid = toId(id);
    if (!pid) return res.status(404).json({ detail: 'Plan not found' });
    const plansCol = getCollection('plans');
    const result = await plansCol.deleteOne({ _id: pid });
    if (result.deletedCount === 0) {
      return res.status(404).json({ detail: 'Plan not found' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listPublicPlans,
  listPlans,
  createPlan,
  updatePlan,
  deletePlan,
};

