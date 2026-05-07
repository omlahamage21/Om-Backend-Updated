const { getCollection, toId, toResponseMany, toResponse } = require('../db');
const { logAuditEvent } = require('../services/auditService');

function requireGymId(req) {
  const gymId = req.user?.gym_id;
  if (!gymId) return null;
  return toId(gymId);
}

async function listApprovals(req, res, next) {
  try {
    const users = getCollection('users');
    const gyms = getCollection('gyms');

    const role = (req.query.role || '').toString().trim();
    const status = (req.query.status || 'pending').toString().trim() || 'pending';
    const q = (req.query.q || '').toString().trim();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));
    const offset = Math.max(0, Number(req.query.offset || 0));

    const filter = { role: { $in: ['trainer', 'member'] } };

    if (role === 'trainer' || role === 'member') filter.role = role;

    if (status === 'pending') filter.approval_status = { $in: ['pending', null] };
    if (status === 'approved') filter.approval_status = 'approved';
    if (status === 'rejected') filter.approval_status = 'rejected';

    if (req.user.role === 'gym_admin') {
      const gid = requireGymId(req);
      if (!gid) return res.json({ items: [], total: 0, limit, offset });
      filter.gym_id = gid;
    } else if (req.user.role === 'master_admin') {
      // master_admin can list across gyms (optional gym_id can be added later)
    }

    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }

    const [total, docs] = await Promise.all([
      users.countDocuments(filter),
      users
        .find(filter, { projection: { hashed_password: 0 } })
        .sort({ created_at: -1 })
        .skip(offset)
        .limit(limit)
        .toArray(),
    ]);

    const gymIds = [...new Set(docs.map((d) => d.gym_id).filter(Boolean))];
    const gymList = gymIds.length ? await gyms.find({ _id: { $in: gymIds } }, { projection: { name: 1 } }).toArray() : [];
    const gymMap = {};
    gymList.forEach((g) => (gymMap[g._id.toString()] = g.name || null));

    const items = toResponseMany(docs).map((u) => ({
      ...u,
      gym_name: u.gym_id ? gymMap[u.gym_id] || null : null,
      approval_status: u.approval_status || 'pending',
    }));

    res.json({ items, total, limit, offset });
  } catch (err) {
    next(err);
  }
}

async function approveUser(req, res, next) {
  try {
    const uid = toId(req.params.id);
    if (!uid) return res.status(404).json({ detail: 'User not found' });

    const users = getCollection('users');
    const scope = { _id: uid, role: { $in: ['trainer', 'member'] } };
    if (req.user.role === 'gym_admin') {
      const gid = requireGymId(req);
      if (!gid) return res.status(404).json({ detail: 'User not found' });
      scope.gym_id = gid;
    }

    const existing = await users.findOne(scope, { projection: { hashed_password: 0 } });
    if (!existing) return res.status(404).json({ detail: 'User not found' });

    const expiresAt = req.body?.expires_at ? new Date(req.body.expires_at) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      return res.status(400).json({ detail: 'Invalid expires_at' });
    }

    const update = {
      approval_status: 'approved',
      approved_at: new Date(),
      approved_by: toId(req.user.id),
      rejected_at: null,
      rejected_by: null,
      rejection_reason: null,
      ...(expiresAt ? { access_expires_at: expiresAt } : {}),
      updated_at: new Date(),
    };
    await users.updateOne({ _id: uid }, { $set: update });
    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });

    await logAuditEvent({
      req,
      actor: req.user,
      action: 'user.approval.approve',
      entity_type: 'user',
      entity_id: uid.toString(),
      gym_id: doc?.gym_id ? doc.gym_id.toString() : null,
      summary: `Approved ${doc?.role || 'user'} ${doc?.email || uid.toString()}`,
      meta: { role: doc?.role || null, access_expires_at: expiresAt ? expiresAt.toISOString() : null },
    });

    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function rejectUser(req, res, next) {
  try {
    const uid = toId(req.params.id);
    if (!uid) return res.status(404).json({ detail: 'User not found' });

    const users = getCollection('users');
    const scope = { _id: uid, role: { $in: ['trainer', 'member'] } };
    if (req.user.role === 'gym_admin') {
      const gid = requireGymId(req);
      if (!gid) return res.status(404).json({ detail: 'User not found' });
      scope.gym_id = gid;
    }

    const existing = await users.findOne(scope, { projection: { hashed_password: 0 } });
    if (!existing) return res.status(404).json({ detail: 'User not found' });

    const reason = (req.body?.reason || '').toString().trim();
    const update = {
      approval_status: 'rejected',
      rejected_at: new Date(),
      rejected_by: toId(req.user.id),
      rejection_reason: reason || 'Rejected',
      updated_at: new Date(),
    };
    await users.updateOne({ _id: uid }, { $set: update });
    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });

    await logAuditEvent({
      req,
      actor: req.user,
      action: 'user.approval.reject',
      entity_type: 'user',
      entity_id: uid.toString(),
      gym_id: doc?.gym_id ? doc.gym_id.toString() : null,
      summary: `Rejected ${doc?.role || 'user'} ${doc?.email || uid.toString()}`,
      meta: { role: doc?.role || null, reason: reason || null },
    });

    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

module.exports = { listApprovals, approveUser, rejectUser };

