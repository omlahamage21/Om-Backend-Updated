const { getCollection, toResponse } = require('../db');
const { sendSalesMeetingRequestEmails } = require('../services/emailService');

async function meetingRequest(req, res, next) {
  try {
    const body = req.body || {};
    const leadsCol = getCollection('sales_leads');
    const now = new Date();
    const doc = {
      name: body.name?.trim(),
      email: String(body.email || '').trim().toLowerCase(),
      phone: body.phone !== undefined ? (String(body.phone).trim() || null) : null,
      gym_name: body.gym_name !== undefined ? (String(body.gym_name).trim() || null) : null,
      plan_interest: body.plan_interest !== undefined ? (String(body.plan_interest).trim() || null) : null,
      preferred_datetime: body.preferred_datetime !== undefined ? (String(body.preferred_datetime).trim() || null) : null,
      message: body.message !== undefined ? (String(body.message).trim() || null) : null,
      source: 'pricing_page',
      created_at: now,
    };

    const { insertedId } = await leadsCol.insertOne(doc);
    const out = { ...doc, id: insertedId.toString() };

    // Non-blocking (email configured in prod)
    sendSalesMeetingRequestEmails({ lead: out }).catch(() => {});

    res.status(201).json(toResponse({ _id: insertedId, ...doc }));
  } catch (err) {
    next(err);
  }
}

module.exports = { meetingRequest };

