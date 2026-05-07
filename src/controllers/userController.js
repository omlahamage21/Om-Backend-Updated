const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { PROTECTED_MASTER_EMAIL } = require('../constants');
const bcrypt = require('bcryptjs');
const { sendVerificationEmail } = require('../services/emailService');
const { logAuditEvent } = require('../services/auditService');

const ADMIN_OTP_EXPIRES_MINUTES = 10;
const ADMIN_OTP_RESEND_COOLDOWN_SECONDS = 60;

function generate6DigitCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function listUsers(req, res, next) {
  try {
    const users = getCollection('users');
    const gyms = getCollection('gyms');
    const role = req.query.role;
    const gymId = req.query.gym_id;

    const filter = {};
    if (role) filter.role = role;
    if (gymId && gymId !== '') filter.gym_id = toId(gymId);

    const docs = await users
      .find(filter, { projection: { hashed_password: 0 } })
      .sort({ created_at: -1 })
      .toArray();

    const gymIds = [...new Set(docs.map((d) => d.gym_id).filter(Boolean))];
    const gymList = gymIds.length
      ? await gyms.find({ _id: { $in: gymIds } }).toArray()
      : [];
    const gymMap = {};
    gymList.forEach((g) => {
      gymMap[g._id.toString()] = g.name;
    });

    const result = docs.map((d) => {
      const out = toResponse(d);
      out.gym_name = out.gym_id ? gymMap[out.gym_id] || null : null;
      return out;
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const { name, email, password, role, gym_name, gym_location, gym_id } = req.body || {};

    const users = getCollection('users');
    const gyms = getCollection('gyms');

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await users.findOne({ email: normalizedEmail });
    if (existing) return res.status(409).json({ detail: 'Email already registered' });

    // If an admin OTP was requested for this email, require it to be verified before account creation.
    // This makes the "Send code → Verify → Tick → Create" flow reliable.
    const adminOtps = getCollection('admin_email_otps');
    const latestOtp = await adminOtps.findOne(
      { email: normalizedEmail },
      { sort: { created_at: -1 }, projection: { verified_at: 1 } }
    );
    if (latestOtp && !latestOtp.verified_at) {
      return res.status(400).json({ detail: 'Please verify the email OTP before creating this user.' });
    }

    const normalizedRole = String(role || '').trim();
    let gymId = null;
    let createdGymId = null;

    if (normalizedRole === 'gym_admin') {
      const gymName = (gym_name || '').toString().trim();
      if (!gymName) {
        return res.status(400).json({ detail: 'Gym name is required for Gym Admin' });
      }
      const address = gym_location && String(gym_location).trim() ? String(gym_location).trim() : null;
      const now = new Date();
      const { insertedId } = await gyms.insertOne({
        name: gymName,
        address,
        plan: 'basic',
        status: 'active',
        is_verified: false,
        verified_at: null,
        verified_by: null,
        // gym owner metadata will be backfilled after the user is created
        created_at: now,
        updated_at: now,
      });
      gymId = insertedId;
      createdGymId = insertedId;
    } else if (normalizedRole === 'trainer' || normalizedRole === 'member') {
      const gid = gym_id && String(gym_id).trim() ? toId(String(gym_id).trim()) : null;
      if (!gid) return res.status(400).json({ detail: 'Gym is required for this role' });
      const gym = await gyms.findOne({ _id: gid });
      if (!gym) return res.status(400).json({ detail: 'Gym not found' });
      if (gym.status === 'suspended') return res.status(400).json({ detail: 'Gym is suspended' });
      gymId = gid;
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const now = new Date();
    const { insertedId } = await users.insertOne({
      name: String(name).trim(),
      email: normalizedEmail,
      hashed_password: hashedPassword,
      role: normalizedRole,
      gym_id: gymId,
      is_active: true,
      email_verified: true, // admin-created accounts should work immediately
      approval_status: 'approved',
      approved_at: now,
      approved_by: toId(req.user.id),
      onboarding_completed: true,
      created_by: toId(req.user.id),
      created_by_name: req.user.name || null,
      created_by_email: req.user.email || null,
      created_via: 'admin',
      created_at: now,
      updated_at: now,
    });

    // Backfill gym ownership metadata (gym was created before the user existed).
    if (createdGymId) {
      try {
        await gyms.updateOne(
          { _id: createdGymId },
          {
            $set: {
              created_by: insertedId,
              created_by_name: String(name).trim(),
              created_by_email: normalizedEmail,
              updated_at: now,
            },
          }
        );
      } catch {
        // Non-blocking.
      }
    }

    const doc = await users.findOne({ _id: insertedId }, { projection: { hashed_password: 0 } });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'user.create',
      entity_type: 'user',
      entity_id: insertedId.toString(),
      gym_id: doc?.gym_id ? doc.gym_id.toString() : null,
      summary: `Created user ${normalizedEmail} (${normalizedRole || 'unknown'})`,
      meta: {
        role: normalizedRole,
        created_via: 'admin',
        created_gym_id: createdGymId ? createdGymId.toString() : null,
      },
    });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function sendAdminEmailOtp(req, res, next) {
  try {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    if (!email) return res.status(400).json({ detail: 'Email is required' });

    const users = getCollection('users');
    const existing = await users.findOne({ email });
    if (existing) {
      return res.status(400).json({ detail: 'Email already registered' });
    }

    const adminOtps = getCollection('admin_email_otps');
    const lastSent = await adminOtps.findOne(
      { email },
      { sort: { created_at: -1 }, projection: { created_at: 1 } }
    );
    if (lastSent && lastSent.created_at) {
      const elapsed = (Date.now() - lastSent.created_at.getTime()) / 1000;
      if (elapsed < ADMIN_OTP_RESEND_COOLDOWN_SECONDS) {
        const retryAfter = Math.ceil(ADMIN_OTP_RESEND_COOLDOWN_SECONDS - elapsed);
        return res.status(429).json({
          detail: `Please wait before requesting another code. Try again in ${retryAfter} seconds.`,
          retry_after_seconds: retryAfter,
        });
      }
    }

    const code = generate6DigitCode();
    const now = new Date();
    const expires = new Date(Date.now() + ADMIN_OTP_EXPIRES_MINUTES * 60 * 1000);
    await adminOtps.insertOne({
      email,
      code,
      expires_at: expires,
      verified_at: null,
      created_by: toId(req.user.id),
      created_by_name: req.user.name || null,
      created_by_email: req.user.email || null,
      created_at: now,
    });

    try {
      await sendVerificationEmail({ to: email, name: 'GymPoint user', code });
    } catch (err) {
      // In development, emailService logs the code to console. In prod, bubble up.
      if (process.env.NODE_ENV !== 'development') {
        return res.status(503).json({ detail: 'We could not send the verification email. Please try again later.' });
      }
    }

    res.json({
      detail: 'Verification code sent. Check your email and enter the 6-digit code.',
      retry_after_seconds: ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
      expires_minutes: ADMIN_OTP_EXPIRES_MINUTES,
    });
  } catch (err) {
    next(err);
  }
}

async function verifyAdminEmailOtp(req, res, next) {
  try {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const code = (req.body?.code || '').toString().trim();
    if (!email || !code) return res.status(400).json({ detail: 'Invalid email or code' });

    const adminOtps = getCollection('admin_email_otps');
    const record = await adminOtps.findOne({ email }, { sort: { created_at: -1 } });
    if (!record || record.code !== code) {
      return res.status(400).json({ detail: 'Invalid verification code' });
    }
    if (record.expires_at && record.expires_at < new Date()) {
      return res.status(400).json({ detail: 'Verification code has expired' });
    }

    await adminOtps.updateOne(
      { _id: record._id },
      { $set: { verified_at: new Date(), verified_by: toId(req.user.id) } }
    );

    res.json({ detail: 'Email verified', verified: true });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const uid = toId(id);
    if (!uid) return res.status(404).json({ detail: 'User not found' });

    const users = getCollection('users');
    const user = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    if (!user) return res.status(404).json({ detail: 'User not found' });

    const isProtectedMaster = user.email === PROTECTED_MASTER_EMAIL || user.is_protected === true;
    if (isProtectedMaster) {
      return res.status(403).json({
        detail: 'This master admin account is protected and cannot be modified or deleted.',
      });
    }

    const { role, gym_id, is_active } = req.body;
    const update = {};
    if (role !== undefined) update.role = role;
    if (gym_id !== undefined) update.gym_id = gym_id && gym_id !== '' ? toId(gym_id) : null;
    if (is_active !== undefined) update.is_active = is_active;

    if (Object.keys(update).length === 0) {
      const out = toResponse(user);
      out.gym_name = user.gym_id ? (await getCollection('gyms').findOne({ _id: user.gym_id }))?.name : null;
      return res.json(out);
    }

    await users.updateOne({ _id: uid }, { $set: update });
    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    const out = toResponse(doc);
    if (out.gym_id) {
      const g = await getCollection('gyms').findOne({ _id: doc.gym_id });
      out.gym_name = g ? g.name : null;
    } else {
      out.gym_name = null;
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function deleteUser(req, res, next) {
  try {
    const { id } = req.params;
    const uid = toId(id);
    if (!uid) return res.status(404).json({ detail: 'User not found' });

    const users = getCollection('users');
    const user = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    if (!user) return res.status(404).json({ detail: 'User not found' });

    const isProtectedMaster = user.email === PROTECTED_MASTER_EMAIL || user.is_protected === true;
    if (isProtectedMaster) {
      return res.status(403).json({
        detail: 'This master admin account is protected and cannot be deleted.',
      });
    }

    if (req.user && req.user.id === id) {
      return res.status(400).json({ detail: 'You cannot delete your own account from here. Use profile or logout.' });
    }

    await users.deleteOne({ _id: uid });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function updateAccessExpiryByEmail(req, res, next) {
  try {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const expiresAt = req.body?.expires_at ? new Date(req.body.expires_at) : null;
    if (!email) return res.status(400).json({ detail: 'Email is required' });
    if (expiresAt && Number.isNaN(expiresAt.getTime())) return res.status(400).json({ detail: 'Invalid expires_at' });

    const users = getCollection('users');
    const filter = { email, role: { $in: ['trainer', 'member'] } };
    if (req.user.role === 'gym_admin') {
      if (!req.user.gym_id) return res.status(404).json({ detail: 'User not found' });
      filter.gym_id = toId(req.user.gym_id);
    }

    const existing = await users.findOne(filter, { projection: { hashed_password: 0 } });
    if (!existing) return res.status(404).json({ detail: 'User not found' });

    await users.updateOne(
      { _id: existing._id },
      { $set: { access_expires_at: expiresAt, updated_at: new Date() } }
    );

    const doc = await users.findOne({ _id: existing._id }, { projection: { hashed_password: 0 } });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'user.access_expiry.update',
      entity_type: 'user',
      entity_id: existing._id.toString(),
      gym_id: doc?.gym_id ? doc.gym_id.toString() : null,
      summary: `Updated access expiry for ${email}`,
      meta: { access_expires_at: expiresAt ? expiresAt.toISOString() : null },
    });

    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

module.exports = { listUsers, createUser, sendAdminEmailOtp, verifyAdminEmailOtp, updateUser, updateAccessExpiryByEmail, deleteUser };
