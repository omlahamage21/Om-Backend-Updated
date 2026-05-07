const { getCollection, toId, toResponseMany, toResponse } = require('../db');
const { monthlyPaiseFromPlanDoc, yearlyPaiseFromPlanDoc } = require('../utils/planPricingFromDoc');

/** JSON-safe plan: numeric `amount_paise` / `yearly_amount_paise` (uses price_display fallback if DB paise missing). */
function serializePlanForClient(doc) {
  if (!doc) return null;
  const o = toResponse(doc);
  const ap = monthlyPaiseFromPlanDoc(doc);
  const yp = yearlyPaiseFromPlanDoc(doc);
  return {
    ...o,
    amount_paise: ap >= 100 ? ap : null,
    yearly_amount_paise: yp >= 100 ? yp : null,
  };
}

async function getPlanById(req, res, next) {
  try {
    const pid = toId(req.params.id);
    if (!pid) return res.status(400).json({ detail: 'Invalid plan id' });
    const plansCol = getCollection('plans');
    const doc = await plansCol.findOne({ _id: pid });
    if (!doc) return res.status(404).json({ detail: 'Plan not found' });
    res.json(serializePlanForClient(doc));
  } catch (err) {
    next(err);
  }
}

async function listPublicPlans(req, res, next) {
  try {
    const plansCol = getCollection('plans');
    const docs = await plansCol
      .find({})
      .sort({ sort_order: 1, _id: 1 })
      .toArray();
    res.json(docs.map(serializePlanForClient));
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
    res.json(docs.map(serializePlanForClient));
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
    res.status(201).json(serializePlanForClient(doc));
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
    res.json(serializePlanForClient(doc));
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
  getPlanById,
  listPublicPlans,
  listPlans,
  createPlan,
  updatePlan,
  deletePlan,
};

