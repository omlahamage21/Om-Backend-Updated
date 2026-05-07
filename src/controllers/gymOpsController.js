const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { logAuditEvent } = require('../services/auditService');

function buildTextSearch(q, fields) {
  if (!q || !String(q).trim()) return null;
  const needle = String(q).trim();
  return { $or: fields.map((f) => ({ [f]: { $regex: needle, $options: 'i' } })) };
}

function normalizeAnnouncement(doc) {
  if (!doc) return null;
  const out = toResponse(doc);
  if (out.gym_id && typeof out.gym_id === 'object' && out.gym_id.toString) out.gym_id = out.gym_id.toString();
  return out;
}

async function listGymAnnouncements(req, res, next) {
  try {
    const { q, status, limit = 50, offset = 0 } = req.query || {};
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.json({ items: [], total: 0, limit: 50, offset: 0 });

    const filter = { gym_id: gid };
    if (status) filter.status = status;
    const qFilter = buildTextSearch(q, ['title', 'body']);
    if (qFilter) Object.assign(filter, qFilter);

    const col = getCollection('gym_announcements');
    const lim = Math.min(Number(limit) || 50, 200);
    const off = Math.max(Number(offset) || 0, 0);
    const [items, total] = await Promise.all([
      col.find(filter).sort({ pinned: -1, created_at: -1 }).skip(off).limit(lim).toArray(),
      col.countDocuments(filter),
    ]);
    res.json({ items: toResponseMany(items), total, limit: lim, offset: off });
  } catch (err) {
    next(err);
  }
}

async function createGymAnnouncement(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(400).json({ detail: 'Gym is required' });
    const { title, body, audience, status, publish_at, expires_at, pinned } = req.body || {};
    const col = getCollection('gym_announcements');
    const now = new Date();
    const doc = {
      gym_id: gid,
      title,
      body,
      audience: audience || ['all'],
      pinned: pinned === true,
      status: status || 'draft',
      publish_at: publish_at ? new Date(publish_at) : null,
      expires_at: expires_at ? new Date(expires_at) : null,
      published_at: (status === 'published') ? now : null,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym_announcement.create',
      entity_type: 'announcement',
      entity_id: insertedId.toString(),
      gym_id: gid.toString(),
      summary: `Created gym announcement "${title}"`,
      meta: { status: doc.status, audience: doc.audience, pinned: doc.pinned },
    });
    res.status(201).json(normalizeAnnouncement(inserted));
  } catch (err) {
    next(err);
  }
}

async function updateGymAnnouncement(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Announcement not found' });
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Announcement not found' });
    const col = getCollection('gym_announcements');
    const existing = await col.findOne({ _id: id, gym_id: gid });
    if (!existing) return res.status(404).json({ detail: 'Announcement not found' });

    const { title, body, audience, status, publish_at, expires_at, pinned } = req.body || {};
    const update = { updated_at: new Date() };
    if (title !== undefined) update.title = title;
    if (body !== undefined) update.body = body;
    if (audience !== undefined) update.audience = audience;
    if (publish_at !== undefined) update.publish_at = publish_at ? new Date(publish_at) : null;
    if (expires_at !== undefined) update.expires_at = expires_at ? new Date(expires_at) : null;
    if (pinned !== undefined) update.pinned = pinned === true;
    if (status !== undefined) {
      update.status = status;
      if (status === 'published' && !existing.published_at) update.published_at = new Date();
      if (status === 'draft') update.published_at = null;
    }
    await col.updateOne({ _id: id, gym_id: gid }, { $set: update });
    const doc = await col.findOne({ _id: id, gym_id: gid });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym_announcement.update',
      entity_type: 'announcement',
      entity_id: id.toString(),
      gym_id: gid.toString(),
      summary: `Updated gym announcement "${doc?.title || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(normalizeAnnouncement(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteGymAnnouncement(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Announcement not found' });
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Announcement not found' });
    const col = getCollection('gym_announcements');
    const existing = await col.findOne({ _id: id, gym_id: gid });
    if (!existing) return res.status(404).json({ detail: 'Announcement not found' });
    await col.deleteOne({ _id: id, gym_id: gid });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym_announcement.delete',
      entity_type: 'announcement',
      entity_id: id.toString(),
      gym_id: gid.toString(),
      summary: `Deleted gym announcement "${existing.title || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

function isAnnouncementActive(a) {
  if (!a) return false;
  if (a.status !== 'published') return false;
  const now = Date.now();
  const publishAt = a.publish_at ? new Date(a.publish_at).getTime() : null;
  const expiresAt = a.expires_at ? new Date(a.expires_at).getTime() : null;
  if (publishAt && publishAt > now) return false;
  if (expiresAt && expiresAt < now) return false;
  return true;
}

async function listMyAnnouncements(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.json({ items: [] });
    const limit = Math.min(Number(req.query?.limit) || 20, 100);

    const col = getCollection('gym_announcements');
    const reads = getCollection('gym_announcement_reads');
    const userId = toId(req.user.id);

    const items = await col.find({ gym_id: gid, status: 'published' }).sort({ pinned: -1, published_at: -1, created_at: -1 }).limit(limit).toArray();
    const ids = items.map((x) => x._id);
    const readDocs = await reads.find({ user_id: userId, announcement_id: { $in: ids } }).project({ announcement_id: 1 }).toArray();
    const readSet = new Set(readDocs.map((r) => (r.announcement_id ? r.announcement_id.toString() : '')));

    const active = items.filter(isAnnouncementActive).map((a) => ({
      ...toResponse(a),
      seen: readSet.has(a._id.toString()),
    }));
    res.json({ items: active });
  } catch (err) {
    next(err);
  }
}

async function markAnnouncementSeen(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Announcement not found' });
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Announcement not found' });
    const col = getCollection('gym_announcements');
    const a = await col.findOne({ _id: id, gym_id: gid, status: 'published' });
    if (!a) return res.status(404).json({ detail: 'Announcement not found' });
    const reads = getCollection('gym_announcement_reads');
    await reads.updateOne(
      { user_id: toId(req.user.id), announcement_id: id },
      { $set: { user_id: toId(req.user.id), announcement_id: id, gym_id: gid, seen_at: new Date() } },
      { upsert: true }
    );
    res.json({ detail: 'Seen' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listGymAnnouncements,
  createGymAnnouncement,
  updateGymAnnouncement,
  deleteGymAnnouncement,
  listMyAnnouncements,
  markAnnouncementSeen,
};

