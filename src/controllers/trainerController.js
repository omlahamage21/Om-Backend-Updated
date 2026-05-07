const bcrypt = require('bcryptjs');
const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { logAuditEvent } = require('../services/auditService');
const config = require('../config');
const { sendAccountCredentialsEmail } = require('../services/emailService');

function requireGymId(req) {
  const gymId = req.user?.gym_id;
  if (!gymId) return null;
  return toId(gymId);
}

async function listTrainers(req, res, next) {
  try {
    const users = getCollection('users');
    const gyms = getCollection('gyms');

    const filter = { role: 'trainer' };
    let resolvedGymId = null;
    if (req.user.role === 'gym_admin') {
      const gid = requireGymId(req);
      if (!gid) return res.json([]);
      filter.gym_id = gid;
      resolvedGymId = gid;
    } else if (req.user.role === 'master_admin') {
      const gymId = req.query.gym_id;
      if (gymId && gymId !== '') {
        const gid = toId(gymId);
        filter.gym_id = gid;
        resolvedGymId = gid;
      }
    }

    const docs = await users
      .find(filter, { projection: { hashed_password: 0 } })
      .sort({ created_at: -1 })
      .toArray();

    const gym = resolvedGymId ? await gyms.findOne({ _id: resolvedGymId }, { projection: { subscription_expiry: 1 } }) : null;
    const access_expires_at = gym?.subscription_expiry ? new Date(gym.subscription_expiry).toISOString() : null;

    const out = toResponseMany(docs).map((t) => ({
      ...t,
      access_expires_at,
    }));

    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function addTrainer(req, res, next) {
  try {
    const { name, email, phone, password, send_credentials, access_expires_at } = req.body;
    const users = getCollection('users');
    const gyms = getCollection('gyms');

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await users.findOne({ email: normalizedEmail });
    if (existing) return res.status(409).json({ detail: 'Email is already in use' });

    // Require admin OTP verification (same flow as Platform Users "Add user")
    const adminOtps = getCollection('admin_email_otps');
    const latestOtp = await adminOtps.findOne(
      { email: normalizedEmail },
      { sort: { created_at: -1 }, projection: { verified_at: 1 } }
    );
    if (!latestOtp || !latestOtp.verified_at) {
      return res.status(400).json({ detail: 'Please verify the email OTP before creating this trainer.' });
    }

    let gymId = null;
    if (req.user.role === 'gym_admin') {
      gymId = requireGymId(req);
      if (!gymId) return res.status(400).json({ detail: 'User is not associated with a gym' });
      const { assertWithinTrainerLimit } = require('../services/planLimitsService');
      const lim = await assertWithinTrainerLimit(gymId);
      if (!lim.ok) {
        return res.status(402).json({
          detail: lim.detail,
          code: 'PLAN_TRAINER_LIMIT',
          limit: lim.limit,
          current: lim.current,
        });
      }
    } else if (req.user.role === 'master_admin') {
      const bodyGymId = req.body.gym_id;
      if (bodyGymId && bodyGymId !== '') gymId = toId(bodyGymId);
    }

    const hashed = bcrypt.hashSync(password, 10);
    const now = new Date();
    const { insertedId } = await users.insertOne({
      name,
      email: normalizedEmail,
      hashed_password: hashed,
      role: 'trainer',
      gym_id: gymId,
      is_active: true,
      email_verified: true, // admin-created trainers should be able to log in immediately
      approval_status: 'approved',
      approved_at: now,
      approved_by: toId(req.user.id),
      onboarding_completed: true,
      created_by: toId(req.user.id),
      created_by_name: req.user.name || null,
      created_by_email: req.user.email || null,
      created_via: 'admin',
      phone: phone || null,
      access_expires_at: access_expires_at ? new Date(access_expires_at) : null,
      created_at: now,
      updated_at: now,
    });

    const doc = await users.findOne({ _id: insertedId }, { projection: { hashed_password: 0 } });
    if (send_credentials !== false) {
      try {
        const gym = gymId ? await gyms.findOne({ _id: gymId }, { projection: { name: 1 } }) : null;
        const base = (config.appBaseUrl || 'http://localhost:8080').replace(/\/$/, '');
        const loginUrl = `${base}/login?email=${encodeURIComponent(normalizedEmail)}`;
        await sendAccountCredentialsEmail({
          to: normalizedEmail,
          name: String(name || '').trim(),
          email: normalizedEmail,
          password: String(password),
          loginUrl,
          role: 'trainer',
          gymName: gym?.name || null,
        });
      } catch {
        // Ignore send failures; account is created.
      }
    }
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'trainer.create',
      entity_type: 'user',
      entity_id: insertedId.toString(),
      gym_id: doc?.gym_id ? doc.gym_id.toString() : null,
      summary: `Created trainer ${normalizedEmail}`,
      meta: { role: 'trainer' },
    });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function updateTrainer(req, res, next) {
  try {
    const { id } = req.params;
    const uid = toId(id);
    if (!uid) return res.status(404).json({ detail: 'Trainer not found' });

    const users = getCollection('users');
    const gymScope = {};

    if (req.user.role === 'gym_admin') {
      const gid = requireGymId(req);
      if (!gid) return res.status(404).json({ detail: 'Trainer not found' });
      gymScope.gym_id = gid;
    }

    const trainer = await users.findOne(
      { _id: uid, role: 'trainer', ...gymScope },
      { projection: { hashed_password: 0 } }
    );
    if (!trainer) return res.status(404).json({ detail: 'Trainer not found' });

    const { name, email, is_active, access_expires_at } = req.body || {};
    const update = {};

    if (name !== undefined) update.name = name;
    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await users.findOne({ email: normalizedEmail, _id: { $ne: uid } });
      if (existing) return res.status(409).json({ detail: 'Email is already in use' });
      update.email = normalizedEmail;
    }
    if (is_active !== undefined) update.is_active = is_active;
    if (access_expires_at !== undefined) {
      update.access_expires_at = access_expires_at ? new Date(access_expires_at) : null;
    }

    if (Object.keys(update).length === 0) return res.json(toResponse(trainer));

    update.updated_at = new Date();
    await users.updateOne({ _id: uid }, { $set: update });
    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'trainer.update',
      entity_type: 'user',
      entity_id: uid.toString(),
      gym_id: doc?.gym_id ? doc.gym_id.toString() : null,
      summary: `Updated trainer ${doc?.email || uid.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteTrainer(req, res, next) {
  try {
    const { id } = req.params;
    const uid = toId(id);
    if (!uid) return res.status(404).json({ detail: 'Trainer not found' });

    const users = getCollection('users');
    const filter = { _id: uid, role: 'trainer' };
    if (req.user.role === 'gym_admin') {
      const gid = requireGymId(req);
      if (!gid) return res.status(404).json({ detail: 'Trainer not found' });
      filter.gym_id = gid;
    }

    const result = await users.deleteOne(filter);
    if (result.deletedCount === 0) return res.status(404).json({ detail: 'Trainer not found' });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'trainer.delete',
      entity_type: 'user',
      entity_id: uid.toString(),
      gym_id: req.user?.gym_id || null,
      summary: `Deleted trainer ${uid.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { listTrainers, addTrainer, updateTrainer, deleteTrainer };

