const { getCollection, ObjectId, toId, toResponse, toResponseMany } = require('../db');

async function addPayment(req, res, next) {
  try {
    const { member_id, amount, currency = 'USD', method } = req.body;
    const gymId = req.user.gym_id;
    if (!gymId) {
      return res.status(400).json({ detail: 'User is not associated with a gym' });
    }
    const mid = toId(member_id);
    const gid = toId(gymId);
    const members = getCollection('members');
    const member = await members.findOne({ _id: mid, gym_id: gid });
    if (!member) return res.status(404).json({ detail: 'Member not found' });
    if (amount == null || amount <= 0) {
      return res.status(400).json({ detail: 'Valid amount is required' });
    }

    const payments = getCollection('payments');
    const { insertedId } = await payments.insertOne({
      member_id: mid,
      amount,
      currency,
      status: 'completed',
      method: method || null,
      created_at: new Date(),
    });
    const doc = await payments.findOne({ _id: insertedId });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function paymentHistory(req, res, next) {
  try {
    const gymId = req.user.gym_id;
    if (!gymId) return res.json([]);
    const gid = toId(gymId);
    const memberIds = await getCollection('members')
      .find({ gym_id: gid })
      .project({ _id: 1 })
      .toArray();
    const ids = memberIds.map((m) => m._id);
    const docs = await getCollection('payments')
      .find({ member_id: { $in: ids } })
      .sort({ created_at: -1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

module.exports = { addPayment, paymentHistory };
