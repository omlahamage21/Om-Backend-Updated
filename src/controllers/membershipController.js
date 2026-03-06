const { getCollection, ObjectId, toId, toResponse, toResponseMany } = require('../db');

async function createMembership(req, res, next) {
  try {
    const { member_id, plan_name, price, billing_period } = req.body;
    const gymId = req.user.gym_id;
    if (!gymId) {
      return res.status(400).json({ detail: 'User is not associated with a gym' });
    }
    const mid = toId(member_id);
    const gid = toId(gymId);
    const members = getCollection('members');
    const member = await members.findOne({ _id: mid, gym_id: gid });
    if (!member) return res.status(404).json({ detail: 'Member not found' });
    if (!plan_name || price == null) {
      return res.status(400).json({ detail: 'plan_name and price are required' });
    }

    const memberships = getCollection('memberships');
    const { insertedId } = await memberships.insertOne({
      member_id: mid,
      plan_name,
      price,
      billing_period: billing_period || 'monthly',
      start_date: new Date(),
      end_date: null,
    });
    const doc = await memberships.findOne({ _id: insertedId });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function listMemberships(req, res, next) {
  try {
    const gymId = req.user.gym_id;
    if (!gymId) return res.json([]);
    const gid = toId(gymId);
    const memberIds = await getCollection('members')
      .find({ gym_id: gid })
      .project({ _id: 1 })
      .toArray();
    const ids = memberIds.map((m) => m._id);
    const docs = await getCollection('memberships')
      .find({ member_id: { $in: ids } })
      .sort({ _id: 1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

module.exports = { createMembership, listMemberships };
