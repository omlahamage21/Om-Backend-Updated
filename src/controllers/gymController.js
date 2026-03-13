const { getCollection, ObjectId, toId, toResponse, toResponseMany } = require('../db');

const DEFAULT_PLAN = 'basic';
const DEFAULT_STATUS = 'active';

function normalizeGym(doc) {
  if (!doc) return null;
  const out = toResponse(doc);
  if (!out.plan) out.plan = DEFAULT_PLAN;
  if (!out.status) out.status = DEFAULT_STATUS;
  return out;
}

async function createGym(req, res, next) {
  try {
    const { name, address, plan, status, subscription_expiry } = req.body;
    if (!name) {
      return res.status(400).json({ detail: 'Name is required' });
    }
    const gyms = getCollection('gyms');
    const { insertedId } = await gyms.insertOne({
      name: name.trim(),
      address: address && address.trim() ? address.trim() : null,
      plan: plan || DEFAULT_PLAN,
      status: status || DEFAULT_STATUS,
      subscription_expiry: subscription_expiry ? new Date(subscription_expiry) : null,
      created_at: new Date(),
    });
    const doc = await gyms.findOne({ _id: insertedId });
    res.status(201).json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

/** Public list for registration (member/trainer) — no auth, returns id & name only */
async function listGymsPublic(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const docs = await gyms.find({}).sort({ name: 1 }).project({ name: 1 }).toArray();
    const result = docs.map((d) => ({ id: d._id.toString(), name: d.name || 'Unnamed Gym' }));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function listGyms(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const docs = await gyms.find({}).sort({ created_at: -1 }).toArray();
    const memberCounts = await members.aggregate([
      { $group: { _id: '$gym_id', count: { $sum: 1 } } },
    ]).toArray();
    const countMap = {};
    memberCounts.forEach((r) => { countMap[r._id ? r._id.toString() : ''] = r.count; });
    const result = docs.map((d) => {
      const out = normalizeGym(d);
      out.member_count = countMap[out.id] || 0;
      return out;
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function updateGym(req, res, next) {
  try {
    const { id } = req.params;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });

    const { name, address, plan, status, subscription_expiry } = req.body;
    const update = {};
    if (name !== undefined) update.name = name.trim();
    if (address !== undefined) update.address = address && address.trim() ? address.trim() : null;
    if (plan !== undefined) update.plan = plan;
    if (status !== undefined) update.status = status;
    if (subscription_expiry !== undefined) update.subscription_expiry = subscription_expiry ? new Date(subscription_expiry) : null;
    if (Object.keys(update).length === 0) {
      return res.json(normalizeGym(gym));
    }
    await gyms.updateOne({ _id: gid }, { $set: update });
    const doc = await gyms.findOne({ _id: gid });
    res.json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

async function getDashboard(req, res, next) {
  try {
    const gymId = req.user.gym_id;
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const memberships = getCollection('memberships');
    const payments = getCollection('payments');

    const totalGyms = await gyms.countDocuments();

    let totalMembers, totalPayments, activeMemberships;
    if (gymId) {
      const gid = toId(gymId);
      totalMembers = await members.countDocuments({ gym_id: gid });
      const paymentDocs = await payments
        .aggregate([
          { $lookup: { from: 'members', localField: 'member_id', foreignField: '_id', as: 'm' } },
          { $unwind: '$m' },
          { $match: { 'm.gym_id': gid } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .toArray();
      totalPayments = paymentDocs[0]?.total ?? 0;
      const memberIds = await members.find({ gym_id: gid }).project({ _id: 1 }).toArray();
      const ids = memberIds.map((m) => m._id);
      activeMemberships = await memberships.countDocuments({ member_id: { $in: ids } });
    } else {
      totalMembers = await members.countDocuments();
      const paymentDocs = await payments
        .aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }])
        .toArray();
      totalPayments = paymentDocs[0]?.total ?? 0;
      activeMemberships = await memberships.countDocuments();
    }

    res.json({
      total_members: totalMembers,
      total_gyms: totalGyms,
      total_payments: totalPayments,
      active_memberships: activeMemberships,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteGym(req, res, next) {
  try {
    const { id } = req.params;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    await gyms.deleteOne({ _id: gid });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { createGym, listGyms, listGymsPublic, updateGym, getDashboard, deleteGym };
