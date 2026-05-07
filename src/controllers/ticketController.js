const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { sendSupportTicketEmails } = require('../services/emailService');
const { logAuditEvent } = require('../services/auditService');

function ticketResponse(doc) {
  const out = toResponse(doc);
  if (!out) return null;
  if (out.user_id && typeof out.user_id === 'object' && out.user_id.toString) out.user_id = out.user_id.toString();
  if (out.gym_id && typeof out.gym_id === 'object' && out.gym_id.toString) out.gym_id = out.gym_id.toString();
  return out;
}
function ticketResponseMany(docs) {
  return docs.map(ticketResponse);
}

async function createTicket(req, res, next) {
  try {
    const {
      subject,
      category,
      message,
      email,
      name,
      phone,
      company,
      gym_name,
      priority,
      preferred_contact,
      page_url,
      reason,
    } = req.body;
    const userId = (req.user && req.user.id) ? req.user.id : null;
    const userGymId = req.user?.gym_id ? toId(req.user.gym_id) : null;
    const userRole = req.user?.role || null;
    const tickets = getCollection('tickets');
    const users = getCollection('users');
    const gyms = getCollection('gyms');
    const now = new Date();

    // If authenticated, prefer verified profile fields (prevents spoofing).
    let resolvedEmail = email;
    let resolvedName = name || null;
    let resolvedPhone = phone || null;
    let resolvedGymName = gym_name || null;
    let resolvedUserCreatedAt = null;
    if (userId) {
      const u = await users.findOne({ _id: toId(userId) }, { projection: { email: 1, name: 1, phone: 1, created_at: 1 } });
      if (u?.email) resolvedEmail = u.email;
      if (u?.name) resolvedName = u.name;
      if (u?.phone) resolvedPhone = u.phone;
      if (u?.created_at) resolvedUserCreatedAt = u.created_at;
      if (userGymId) {
        const g = await gyms.findOne({ _id: userGymId }, { projection: { name: 1 } });
        if (g?.name) resolvedGymName = g.name;
      }
    }

    const { insertedId } = await tickets.insertOne({
      subject,
      category: category || 'general',
      reason: reason || null,
      message,
      email: resolvedEmail,
      name: resolvedName,
      phone: resolvedPhone,
      company: company || null,
      gym_id: userGymId || null,
      gym_name: resolvedGymName,
      user_role: userRole,
      user_created_at: resolvedUserCreatedAt,
      priority: priority || 'medium',
      preferred_contact: preferred_contact || 'email',
      page_url: page_url || null,
      user_id: userId ? toId(userId) : null,
      source: 'support_popup',
      status: 'open',
      admin_notes: null,
      solved_at: null,
      created_at: now,
      updated_at: now,
    });
    const doc = await tickets.findOne({ _id: insertedId });
    const response = ticketResponse(doc);

    try {
      await sendSupportTicketEmails({ ticket: response, source: 'support_popup' });
    } catch (mailErr) {
      // eslint-disable-next-line no-console
      console.error('[GymPoint] Ticket created but email notification failed:', mailErr.message);
    }

    res.status(201).json(response);
  } catch (err) {
    next(err);
  }
}

async function submitContact(req, res, next) {
  try {
    const { name, email, phone, company, subject, category, message } = req.body;
    const tickets = getCollection('tickets');
    const now = new Date();
    const { insertedId } = await tickets.insertOne({
      subject: subject || 'Contact form submission',
      category: category || 'general',
      message,
      email,
      name: name || null,
      phone: phone || null,
      company: company || null,
      gym_name: company || null,
      priority: 'medium',
      preferred_contact: phone ? 'phone' : 'email',
      page_url: '/contact',
      user_id: null,
      source: 'contact_form',
      status: 'open',
      admin_notes: null,
      solved_at: null,
      created_at: now,
      updated_at: now,
    });

    const inserted = await tickets.findOne({ _id: insertedId });
    const response = ticketResponse(inserted);
    try {
      await sendSupportTicketEmails({ ticket: response, source: 'contact_form' });
    } catch (mailErr) {
      // eslint-disable-next-line no-console
      console.error('[GymPoint] Contact ticket saved but email notification failed:', mailErr.message);
    }

    res.status(201).json({ detail: 'Thank you. We have received your message and will get back to you soon.' });
  } catch (err) {
    next(err);
  }
}

async function listTickets(req, res, next) {
  try {
    const tickets = getCollection('tickets');
    const isMaster = req.user && req.user.role === 'master_admin';
    const isGymAdmin = req.user && req.user.role === 'gym_admin';
    let filter = {};
    if (!isMaster) {
      if (isGymAdmin) {
        const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
        filter = gid ? { gym_id: gid } : { gym_id: null };
      } else {
        filter = { user_id: req.user ? toId(req.user.id) : null };
      }
    }
    const docs = await tickets.find(filter).sort({ created_at: -1 }).toArray();
    res.json(ticketResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

async function getTicket(req, res, next) {
  try {
    const { id } = req.params;
    const tid = toId(id);
    if (!tid) return res.status(404).json({ detail: 'Ticket not found' });
    const tickets = getCollection('tickets');
    const doc = await tickets.findOne({ _id: tid });
    if (!doc) return res.status(404).json({ detail: 'Ticket not found' });
    const isMaster = req.user && req.user.role === 'master_admin';
    if (!isMaster && (!req.user || doc.user_id?.toString() !== req.user.id)) {
      return res.status(403).json({ detail: 'Not allowed to view this ticket' });
    }
    res.json(ticketResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function updateTicket(req, res, next) {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;
    const tid = toId(id);
    if (!tid) return res.status(404).json({ detail: 'Ticket not found' });
    const tickets = getCollection('tickets');
    const doc = await tickets.findOne({ _id: tid });
    if (!doc) return res.status(404).json({ detail: 'Ticket not found' });
    const isMaster = req.user && req.user.role === 'master_admin';
    const isGymAdmin = req.user && req.user.role === 'gym_admin';
    if (isGymAdmin) {
      const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
      if (!gid || !doc.gym_id || doc.gym_id.toString() !== gid.toString()) {
        return res.status(403).json({ detail: 'Not allowed to update this ticket' });
      }
    } else if (!isMaster) {
      return res.status(403).json({ detail: 'Not allowed to update this ticket' });
    }
    const update = { updated_at: new Date() };
    if (status !== undefined) update.status = status;
    if (admin_notes !== undefined) update.admin_notes = admin_notes;
    if (status === 'solved') update.solved_at = new Date();
    await tickets.updateOne({ _id: tid }, { $set: update });
    const updated = await tickets.findOne({ _id: tid });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'ticket.update',
      entity_type: 'ticket',
      entity_id: tid.toString(),
      gym_id: req.user?.gym_id || null,
      summary: `Updated ticket ${updated?.subject || tid.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(ticketResponse(updated));
  } catch (err) {
    next(err);
  }
}

module.exports = { createTicket, submitContact, listTickets, getTicket, updateTicket };
