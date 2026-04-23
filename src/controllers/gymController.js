const { getCollection, toId, toResponse, toResponseMany } = require('../db');

const DEFAULT_PLAN = 'basic';
const DEFAULT_STATUS = 'active';
const DEFAULT_IS_VERIFIED = true;

function verifiedGymsFilter() {
  return {
    $and: [
      { $or: [{ is_verified: true }, { is_verified: { $exists: false } }] },
      { $or: [{ status: 'active' }, { status: { $exists: false } }, { status: null }] },
    ],
  };
}

function extractCityFromAddress(address) {
  if (!address || typeof address !== 'string') return null;
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  return parts[parts.length - 1];
}

function formatUptime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

function normalizeGym(doc) {
  if (!doc) return null;
  const out = toResponse(doc);
  if (!out.plan) out.plan = DEFAULT_PLAN;
  if (!out.status) out.status = DEFAULT_STATUS;
  if (out.is_verified === undefined) out.is_verified = DEFAULT_IS_VERIFIED;
  return out;
}

async function createGym(req, res, next) {
  try {
    const { name, address, plan, status, subscription_expiry } = req.body;
    if (!name) {
      return res.status(400).json({ detail: 'Name is required' });
    }
    const gyms = getCollection('gyms');
    const createdById = req.user?.id ? toId(req.user.id) : null;
    const { insertedId } = await gyms.insertOne({
      name: name.trim(),
      address: address && address.trim() ? address.trim() : null,
      plan: plan || DEFAULT_PLAN,
      status: status || DEFAULT_STATUS,
      subscription_expiry: subscription_expiry ? new Date(subscription_expiry) : null,
      is_verified: false,
      verified_at: null,
      verified_by: null,
      created_by: createdById,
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
    const docs = await gyms.find(verifiedGymsFilter()).sort({ name: 1 }).project({ name: 1 }).toArray();
    const result = docs.map((d) => ({ id: d._id.toString(), name: d.name || 'Unnamed Gym' }));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getPublicOverview(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const aiPlans = getCollection('ai_plans');

    const verifiedGyms = await gyms
      .find(verifiedGymsFilter())
      .sort({ verified_at: -1, created_at: -1, name: 1 })
      .toArray();

    const gymIds = verifiedGyms.map((g) => g._id);
    const memberCountsMap = {};
    let totalActiveMembers = 0;

    if (gymIds.length > 0) {
      const memberCounts = await members
        .aggregate([
          {
            $match: {
              gym_id: { $in: gymIds },
              $or: [{ status: 'active' }, { status: { $exists: false } }, { status: null }],
            },
          },
          { $group: { _id: '$gym_id', count: { $sum: 1 } } },
        ])
        .toArray();

      for (const row of memberCounts) {
        const key = row._id ? row._id.toString() : '';
        const count = Number(row.count) || 0;
        memberCountsMap[key] = count;
        totalActiveMembers += count;
      }
    }

    const cities = new Set();
    const verifiedGymsOut = verifiedGyms.map((gym) => {
      const id = gym._id.toString();
      const city = extractCityFromAddress(gym.address);
      if (city) cities.add(city);
      return {
        id,
        name: gym.name || 'Unnamed Gym',
        address: gym.address || null,
        city,
        member_count: memberCountsMap[id] || 0,
        is_verified: true,
        verified_at: gym.verified_at || null,
      };
    });

    const aiPlansGenerated = await aiPlans.countDocuments({});
    const uptimeSeconds = Math.floor(process.uptime());

    res.json({
      stats: {
        gyms_onboarded: verifiedGymsOut.length,
        active_members: totalActiveMembers,
        ai_plans_generated: aiPlansGenerated,
        uptime_seconds: uptimeSeconds,
        uptime_display: formatUptime(uptimeSeconds),
      },
      coverage: {
        cities_count: cities.size,
        cities: Array.from(cities),
      },
      verified_gyms: verifiedGymsOut,
    });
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

    const { name, address, plan, status, subscription_expiry, is_verified } = req.body;
    const update = {};
    if (name !== undefined) update.name = name.trim();
    if (address !== undefined) update.address = address && address.trim() ? address.trim() : null;
    if (plan !== undefined) update.plan = plan;
    if (status !== undefined) update.status = status;
    if (subscription_expiry !== undefined) update.subscription_expiry = subscription_expiry ? new Date(subscription_expiry) : null;
    if (is_verified !== undefined) {
      update.is_verified = is_verified;
      if (is_verified) {
        update.verified_at = new Date();
        update.verified_by = req.user?.id ? toId(req.user.id) : null;
      } else {
        update.verified_at = null;
        update.verified_by = null;
      }
    }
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

async function listPendingGyms(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const docs = await gyms
      .find({ is_verified: false })
      .sort({ created_at: -1 })
      .toArray();
    const result = docs.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      address: d.address,
      city: extractCityFromAddress(d.address),
      plan: d.plan || DEFAULT_PLAN,
      status: d.status || DEFAULT_STATUS,
      created_at: d.created_at,
      created_by: d.created_by,
    }));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function verifyGym(req, res, next) {
  try {
    const { id } = req.params;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    
    const verifierId = req.user?.id ? toId(req.user.id) : null;
    await gyms.updateOne(
      { _id: gid },
      {
        $set: {
          is_verified: true,
          verified_at: new Date(),
          verified_by: verifierId,
        },
      }
    );
    const doc = await gyms.findOne({ _id: gid });
    res.json({
      message: `Gym "${doc.name}" has been verified successfully`,
      gym: normalizeGym(doc),
    });
  } catch (err) {
    next(err);
  }
}

async function rejectGym(req, res, next) {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    
    await gyms.updateOne(
      { _id: gid },
      {
        $set: {
          is_verified: false,
          rejection_reason: reason || 'Rejected by admin',
          rejected_at: new Date(),
          rejected_by: req.user?.id ? toId(req.user.id) : null,
        },
      }
    );
    const doc = await gyms.findOne({ _id: gid });
    res.json({
      message: `Gym "${doc.name}" has been rejected`,
      gym: normalizeGym(doc),
    });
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
    const pendingGymsCount = await gyms.countDocuments({ is_verified: false });
    const verifiedGymsCount = await gyms.countDocuments({ is_verified: true });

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
      verified_gyms: verifiedGymsCount,
      pending_gyms: pendingGymsCount,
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

module.exports = {
  createGym,
  listGyms,
  listGymsPublic,
  getPublicOverview,
  updateGym,
  getDashboard,
  deleteGym,
  listPendingGyms,
  verifyGym,
  rejectGym,
};
