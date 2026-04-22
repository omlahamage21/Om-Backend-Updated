const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { sendSupportTicketEmails } = require('../services/emailService');

function ticketResponse(doc) {
  const out = toResponse(doc);
  if (!out) return null;
  if (out.user_id && typeof out.user_id === 'object' && out.user_id.toString) out.user_id = out.user_id.toString();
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
    } = req.body;
    const userId = (req.user && req.user.id) ? req.user.id : null;
    const tickets = getCollection('tickets');
    const now = new Date();
    const { insertedId } = await tickets.insertOne({
      subject,
      category: category || 'general',
      message,
      email,
      name: name || null,
      phone: phone || null,
      company: company || null,
      gym_name: gym_name || null,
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
    const filter = isMaster ? {} : { user_id: req.user ? toId(req.user.id) : null };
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
    const update = { updated_at: new Date() };
    if (status !== undefined) update.status = status;
    if (admin_notes !== undefined) update.admin_notes = admin_notes;
    if (status === 'solved') update.solved_at = new Date();
    await tickets.updateOne({ _id: tid }, { $set: update });
    const updated = await tickets.findOne({ _id: tid });
    res.json(ticketResponse(updated));
  } catch (err) {
    next(err);
  }
}

module.exports = { createTicket, submitContact, listTickets, getTicket, updateTicket };
