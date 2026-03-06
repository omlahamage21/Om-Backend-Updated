const { getCollection, ObjectId, toId, toResponse } = require('../db');

async function createGym(req, res, next) {
  try {
    const { name, address } = req.body;
    if (!name) {
      return res.status(400).json({ detail: 'Name is required' });
    }
    const gyms = getCollection('gyms');
    const { insertedId } = await gyms.insertOne({
      name: name || '',
      address: address || null,
      created_at: new Date(),
    });
    const doc = await gyms.findOne({ _id: insertedId });
    res.status(201).json(toResponse(doc));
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

module.exports = { createGym, getDashboard };
