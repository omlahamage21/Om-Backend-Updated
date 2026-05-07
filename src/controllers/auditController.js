const { getCollection, toId, toResponseMany } = require('../db');

async function listAuditEvents(req, res, next) {
  try {
    const {
      q,
      action,
      entity_type,
      actor_role,
      gym_id,
      from,
      to,
      limit = 50,
      offset = 0,
    } = req.query || {};

    const filter = {};
    if (action) filter.action = action;
    if (entity_type) filter.entity_type = entity_type;
    if (actor_role) filter.actor_role = actor_role;
    if (gym_id) {
      const gid = toId(gym_id);
      if (gid) filter.gym_id = gid;
    }
    if (from || to) {
      filter.created_at = {};
      if (from) filter.created_at.$gte = new Date(from);
      if (to) filter.created_at.$lte = new Date(to);
    }

    if (q && String(q).trim()) {
      const needle = String(q).trim();
      filter.$or = [
        { action: { $regex: needle, $options: 'i' } },
        { entity_type: { $regex: needle, $options: 'i' } },
        { summary: { $regex: needle, $options: 'i' } },
        { actor_email: { $regex: needle, $options: 'i' } },
        { actor_name: { $regex: needle, $options: 'i' } },
      ];
    }

    const audits = getCollection('audit_events');
    const lim = Math.min(Number(limit) || 50, 200);
    const off = Math.max(Number(offset) || 0, 0);

    const [items, total] = await Promise.all([
      audits.find(filter).sort({ created_at: -1 }).skip(off).limit(lim).toArray(),
      audits.countDocuments(filter),
    ]);

    res.json({
      items: toResponseMany(items),
      total,
      limit: lim,
      offset: off,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAuditEvents };

