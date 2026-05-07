const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { logAuditEvent } = require('../services/auditService');

function buildTextSearch(q, fields) {
  if (!q || !String(q).trim()) return null;
  const needle = String(q).trim();
  return { $or: fields.map((f) => ({ [f]: { $regex: needle, $options: 'i' } })) };
}

async function listAnnouncements(req, res, next) {
  try {
    const { q, status, limit = 50, offset = 0 } = req.query || {};
    const filter = {};
    if (status) filter.status = status;
    const qFilter = buildTextSearch(q, ['title', 'body']);
    if (qFilter) Object.assign(filter, qFilter);

    const col = getCollection('announcements');
    const lim = Math.min(Number(limit) || 50, 200);
    const off = Math.max(Number(offset) || 0, 0);
    const [items, total] = await Promise.all([
      col.find(filter).sort({ created_at: -1 }).skip(off).limit(lim).toArray(),
      col.countDocuments(filter),
    ]);
    res.json({ items: toResponseMany(items), total, limit: lim, offset: off });
  } catch (err) {
    next(err);
  }
}

async function createAnnouncement(req, res, next) {
  try {
    const { title, body, audience, status, publish_at, expires_at } = req.body || {};
    const col = getCollection('announcements');
    const now = new Date();
    const doc = {
      title,
      body,
      audience: audience || ['public'],
      status: status || 'draft',
      publish_at: publish_at ? new Date(publish_at) : null,
      expires_at: expires_at ? new Date(expires_at) : null,
      published_at: status === 'published' ? now : null,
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
      action: 'announcement.create',
      entity_type: 'announcement',
      entity_id: insertedId.toString(),
      summary: `Created announcement "${title}"`,
      meta: { status: doc.status, audience: doc.audience },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}

async function updateAnnouncement(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Announcement not found' });
    const col = getCollection('announcements');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Announcement not found' });

    const { title, body, audience, status, publish_at, expires_at } = req.body || {};
    const update = { updated_at: new Date() };
    if (title !== undefined) update.title = title;
    if (body !== undefined) update.body = body;
    if (audience !== undefined) update.audience = audience;
    if (publish_at !== undefined) update.publish_at = publish_at ? new Date(publish_at) : null;
    if (expires_at !== undefined) update.expires_at = expires_at ? new Date(expires_at) : null;
    if (status !== undefined) {
      update.status = status;
      if (status === 'published' && !existing.published_at) update.published_at = new Date();
      if (status === 'draft') update.published_at = null;
    }
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'announcement.update',
      entity_type: 'announcement',
      entity_id: id.toString(),
      summary: `Updated announcement "${doc?.title || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteAnnouncement(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Announcement not found' });
    const col = getCollection('announcements');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Announcement not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'announcement.delete',
      entity_type: 'announcement',
      entity_id: id.toString(),
      summary: `Deleted announcement "${existing.title || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function listEmailTemplates(req, res, next) {
  try {
    const { q, status, type, limit = 50, offset = 0 } = req.query || {};
    const filter = {};
    if (status) filter.is_active = status === 'active';
    if (type) filter.category = type;
    const qFilter = buildTextSearch(q, ['name', 'key', 'subject']);
    if (qFilter) Object.assign(filter, qFilter);

    const col = getCollection('email_templates');
    const lim = Math.min(Number(limit) || 50, 200);
    const off = Math.max(Number(offset) || 0, 0);
    const [items, total] = await Promise.all([
      col.find(filter).sort({ updated_at: -1 }).skip(off).limit(lim).toArray(),
      col.countDocuments(filter),
    ]);
    res.json({ items: toResponseMany(items), total, limit: lim, offset: off });
  } catch (err) {
    next(err);
  }
}

async function createEmailTemplate(req, res, next) {
  try {
    const { name, key, category, subject, html, text, is_active } = req.body || {};
    const col = getCollection('email_templates');
    const normalizedKey = String(key).trim();
    const exists = await col.findOne({ key: normalizedKey });
    if (exists) return res.status(409).json({ detail: 'Template key already exists' });
    const now = new Date();
    const doc = {
      name,
      key: normalizedKey,
      category: category || null,
      subject,
      html: html || null,
      text: text || null,
      is_active: is_active !== false,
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
      action: 'email_template.create',
      entity_type: 'email_template',
      entity_id: insertedId.toString(),
      summary: `Created email template "${name}" (${normalizedKey})`,
      meta: { category: doc.category, is_active: doc.is_active },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}

async function updateEmailTemplate(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Template not found' });
    const col = getCollection('email_templates');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Template not found' });

    const { name, key, category, subject, html, text, is_active } = req.body || {};
    const update = { updated_at: new Date() };
    if (name !== undefined) update.name = name;
    if (category !== undefined) update.category = category || null;
    if (subject !== undefined) update.subject = subject;
    if (html !== undefined) update.html = html || null;
    if (text !== undefined) update.text = text || null;
    if (is_active !== undefined) update.is_active = is_active;
    if (key !== undefined) {
      const normalizedKey = String(key).trim();
      const other = await col.findOne({ key: normalizedKey, _id: { $ne: id } });
      if (other) return res.status(409).json({ detail: 'Template key already exists' });
      update.key = normalizedKey;
    }

    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'email_template.update',
      entity_type: 'email_template',
      entity_id: id.toString(),
      summary: `Updated email template "${doc?.name || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteEmailTemplate(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Template not found' });
    const col = getCollection('email_templates');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Template not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'email_template.delete',
      entity_type: 'email_template',
      entity_id: id.toString(),
      summary: `Deleted email template "${existing.name || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function listMessageCampaigns(req, res, next) {
  try {
    const { q, status, type, limit = 50, offset = 0 } = req.query || {};
    const filter = {};
    if (status) filter.status = status;
    if (type) filter.channel = type;
    const qFilter = buildTextSearch(q, ['title', 'message', 'channel']);
    if (qFilter) Object.assign(filter, qFilter);

    const col = getCollection('message_campaigns');
    const lim = Math.min(Number(limit) || 50, 200);
    const off = Math.max(Number(offset) || 0, 0);
    const [items, total] = await Promise.all([
      col.find(filter).sort({ created_at: -1 }).skip(off).limit(lim).toArray(),
      col.countDocuments(filter),
    ]);
    res.json({ items: toResponseMany(items), total, limit: lim, offset: off });
  } catch (err) {
    next(err);
  }
}

async function createMessageCampaign(req, res, next) {
  try {
    const { title, channel, message, to, status } = req.body || {};
    const col = getCollection('message_campaigns');
    const now = new Date();
    const doc = {
      title,
      channel,
      message,
      to,
      status: status || 'draft',
      sent_at: status === 'sent' ? now : null,
      provider: null,
      provider_meta: null,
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
      action: 'message_campaign.create',
      entity_type: 'message_campaign',
      entity_id: insertedId.toString(),
      summary: `Created ${channel} campaign "${title}"`,
      meta: { status: doc.status, recipients: Array.isArray(to) ? to.length : 0 },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}

async function updateMessageCampaign(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Campaign not found' });
    const col = getCollection('message_campaigns');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Campaign not found' });

    const { title, message, to, status } = req.body || {};
    const update = { updated_at: new Date() };
    if (title !== undefined) update.title = title;
    if (message !== undefined) update.message = message;
    if (to !== undefined) update.to = to;
    if (status !== undefined) {
      update.status = status;
      if (status === 'sent' && !existing.sent_at) update.sent_at = new Date();
      if (status === 'draft') update.sent_at = null;
    }

    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'message_campaign.update',
      entity_type: 'message_campaign',
      entity_id: id.toString(),
      summary: `Updated ${doc?.channel || 'message'} campaign "${doc?.title || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteMessageCampaign(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Campaign not found' });
    const col = getCollection('message_campaigns');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Campaign not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'message_campaign.delete',
      entity_type: 'message_campaign',
      entity_id: id.toString(),
      summary: `Deleted ${existing.channel} campaign "${existing.title || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listEmailTemplates,
  createEmailTemplate,
  updateEmailTemplate,
  deleteEmailTemplate,
  listMessageCampaigns,
  createMessageCampaign,
  updateMessageCampaign,
  deleteMessageCampaign,
};

