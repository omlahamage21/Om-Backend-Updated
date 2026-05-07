const { getCollection, ObjectId, toId, toResponse, toResponseMany } = require('../db');
const { logAuditEvent } = require('../services/auditService');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { sendAccountCredentialsEmail } = require('../services/emailService');

async function addMember(req, res, next) {
  try {
    const { name, email, phone, password, send_credentials, access_expires_at, status, trainer_id, gym_id } = req.body;
    const gymId = req.user.role === 'master_admin' ? gym_id : req.user.gym_id;
    if (!gymId) return res.status(400).json({ detail: 'Gym is required' });
    if (!name) {
      return res.status(400).json({ detail: 'Name is required' });
    }
    const gid = toId(gymId);
    if (!gid) return res.status(400).json({ detail: 'Invalid gym ID' });
    if (req.user.role === 'gym_admin') {
      const { assertWithinMemberLimit } = require('../services/planLimitsService');
      const lim = await assertWithinMemberLimit(gid);
      if (!lim.ok) {
        return res.status(402).json({
          detail: lim.detail,
          code: 'PLAN_MEMBER_LIMIT',
          limit: lim.limit,
          current: lim.current,
        });
      }
    }
    const members = getCollection('members');
    const users = getCollection('users');
    const gyms = getCollection('gyms');

    let trainerId = null;
    if (trainer_id) {
      trainerId = toId(trainer_id);
      if (!trainerId) {
        return res.status(400).json({ detail: 'Invalid trainer ID' });
      }
      const trainer = await users.findOne({ _id: trainerId, role: 'trainer', gym_id: gid });
      if (!trainer) {
        return res.status(400).json({ detail: 'Trainer not found for this gym' });
      }
    }

    const normalizedEmail = email ? String(email).trim().toLowerCase() : '';
    const normalizedPassword = password ? String(password) : '';

    // If email+password provided, create a login account too (gym-admin created member).
    if (normalizedEmail) {
      const existingUser = await users.findOne({ email: normalizedEmail });
      if (existingUser) {
        // We can still create member record, but do not overwrite an existing account.
        // Keep behavior predictable: require unique email for creating login credentials.
        return res.status(409).json({ detail: 'Email is already registered' });
      }

      if (!normalizedPassword || normalizedPassword.length < 8) {
        return res.status(400).json({ detail: 'Password is required (min 8) to create login credentials.' });
      }

      // Require admin OTP verification (same as addTrainer/createUser flows)
      const adminOtps = getCollection('admin_email_otps');
      const latestOtp = await adminOtps.findOne(
        { email: normalizedEmail },
        { sort: { created_at: -1 }, projection: { verified_at: 1 } }
      );
      if (!latestOtp || !latestOtp.verified_at) {
        return res.status(400).json({ detail: 'Please verify the email OTP before creating this member.' });
      }

      const now = new Date();
      const hashed = bcrypt.hashSync(normalizedPassword, 10);
      await users.insertOne({
        name: String(name).trim(),
        email: normalizedEmail,
        hashed_password: hashed,
        role: 'member',
        gym_id: gid,
        is_active: true,
        email_verified: true,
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

      if (send_credentials !== false) {
        try {
          const gym = await gyms.findOne({ _id: gid }, { projection: { name: 1 } });
          const base = (config.appBaseUrl || 'http://localhost:8080').replace(/\/$/, '');
          const loginUrl = `${base}/login?email=${encodeURIComponent(normalizedEmail)}`;
          await sendAccountCredentialsEmail({
            to: normalizedEmail,
            name: String(name).trim(),
            email: normalizedEmail,
            password: normalizedPassword,
            loginUrl,
            role: 'member',
            gymName: gym?.name || null,
          });
        } catch (err) {
          // Do not fail member creation if email sending fails.
        }
      }
    }

    const { insertedId } = await members.insertOne({
      gym_id: gid,
      name: String(name).trim(),
      email: normalizedEmail || null,
      phone: phone || null,
      status: status || 'active',
      trainer_id: trainerId,
      ...(trainerId
        ? {
            trainer_assigned_at: new Date(),
            trainer_assigned_by: toId(req.user.id),
          }
        : {}),
      created_at: new Date(),
    });
    const doc = await members.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'member.create',
      entity_type: 'member',
      entity_id: insertedId.toString(),
      gym_id: gid.toString(),
      summary: `Created member ${String(name).trim()}`,
      meta: { status: status || 'active', trainer_id: trainerId ? trainerId.toString() : null },
    });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    const gymId = req.user.role === 'master_admin' ? req.query.gym_id : req.user.gym_id;
    if (!gymId) return res.json([]);
    const gid = toId(gymId);
    if (!gid) return res.status(400).json({ detail: 'Invalid gym ID' });
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const docs = await members.find({ gym_id: gid }).sort({ _id: 1 }).toArray();

    const gym = await gyms.findOne({ _id: gid }, { projection: { subscription_expiry: 1 } });
    const access_expires_at = gym?.subscription_expiry ? new Date(gym.subscription_expiry).toISOString() : null;

    const trainerIds = [...new Set(docs.map((m) => m.trainer_id).filter(Boolean).map((id) => id.toString()))];
    const trainersMap = {};
    const users = getCollection('users');
    if (trainerIds.length > 0) {
      const trainers = await users
        .find(
          { _id: { $in: trainerIds.map((t) => toId(t)) }, role: 'trainer', gym_id: gid },
          { projection: { name: 1, email: 1 } }
        )
        .toArray();
      trainers.forEach((t) => {
        trainersMap[t._id.toString()] = { name: t.name || 'Trainer', email: t.email || null };
      });
    }

    // Optional: enrich member row with profile image if a matching user exists (by email).
    const memberEmails = [
      ...new Set(
        docs
          .map((m) => (m.email ? String(m.email).trim().toLowerCase() : ''))
          .filter(Boolean)
      ),
    ];
    const profileMap = {};
    if (memberEmails.length > 0) {
      const userDocs = await users
        .find(
          { email: { $in: memberEmails }, gym_id: gid },
          { projection: { email: 1, profile_image_url: 1, access_expires_at: 1 } }
        )
        .toArray();
      userDocs.forEach((u) => {
        const key = u.email ? String(u.email).trim().toLowerCase() : '';
        if (!key) return;
        profileMap[key] = { profile_image_url: u.profile_image_url || null, access_expires_at: u.access_expires_at || null };
      });
    }

    const out = toResponseMany(docs).map((m) => {
      const tid = m.trainer_id || null;
      const meta = tid ? trainersMap[tid] : null;
      const emailKey = m.email ? String(m.email).trim().toLowerCase() : '';
      const metaUser = emailKey ? profileMap[emailKey] || null : null;
      return {
        ...m,
        trainer_name: meta?.name ?? null,
        trainer_email: meta?.email ?? null,
        profile_image_url: metaUser?.profile_image_url || null,
        access_expires_at: metaUser?.access_expires_at ? new Date(metaUser.access_expires_at).toISOString() : access_expires_at,
      };
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const { id } = req.params;
    const mid = toId(id);
    if (!mid) return res.status(404).json({ detail: 'Member not found' });
    const members = getCollection('members');
    const member = await members.findOne(
      req.user.role === 'master_admin'
        ? { _id: mid }
        : { _id: mid, gym_id: toId(req.user.gym_id) }
    );
    if (!member) return res.status(404).json({ detail: 'Member not found' });

    const { name, email, phone, status } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (email !== undefined) update.email = email;
    if (phone !== undefined) update.phone = phone;
    if (status !== undefined) update.status = status;
    if (Object.keys(update).length === 0) {
      return res.json(toResponse(member));
    }
    await members.updateOne({ _id: mid }, { $set: update });
    const doc = await members.findOne({ _id: mid });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'member.update',
      entity_type: 'member',
      entity_id: mid.toString(),
      gym_id: (doc?.gym_id && doc.gym_id.toString) ? doc.gym_id.toString() : (req.user?.gym_id || null),
      summary: `Updated member ${doc?.name || mid.toString()}`,
      meta: { changed: Object.keys(update) },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteMember(req, res, next) {
  try {
    const { id } = req.params;
    const mid = toId(id);
    if (!mid) return res.status(404).json({ detail: 'Member not found' });
    const members = getCollection('members');
    const result = await members.deleteOne(
      req.user.role === 'master_admin'
        ? { _id: mid }
        : { _id: mid, gym_id: toId(req.user.gym_id) }
    );
    if (result.deletedCount === 0) return res.status(404).json({ detail: 'Member not found' });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'member.delete',
      entity_type: 'member',
      entity_id: mid.toString(),
      gym_id: req.user?.gym_id || null,
      summary: `Deleted member ${mid.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function assignTrainer(req, res, next) {
  try {
    const { id } = req.params;
    const mid = toId(id);
    if (!mid) return res.status(404).json({ detail: 'Member not found' });

    const members = getCollection('members');
    const member = await members.findOne(
      req.user.role === 'master_admin'
        ? { _id: mid }
        : { _id: mid, gym_id: toId(req.user.gym_id) }
    );
    if (!member) return res.status(404).json({ detail: 'Member not found' });

    const rawTrainerId = req.body?.trainer_id;
    const trainerId = rawTrainerId ? toId(rawTrainerId) : null;

    if (trainerId) {
      const users = getCollection('users');
      const trainer = await users.findOne({ _id: trainerId, role: 'trainer', gym_id: member.gym_id });
      if (!trainer) {
        return res.status(400).json({ detail: 'Trainer not found for this gym' });
      }
    }

    await members.updateOne(
      { _id: mid },
      {
        $set: {
          trainer_id: trainerId,
          trainer_assigned_at: new Date(),
          trainer_assigned_by: toId(req.user.id),
        },
      }
    );
    const doc = await members.findOne({ _id: mid });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'member.assign_trainer',
      entity_type: 'member',
      entity_id: mid.toString(),
      gym_id: (doc?.gym_id && doc.gym_id.toString) ? doc.gym_id.toString() : (req.user?.gym_id || null),
      summary: `Assigned trainer to member ${doc?.name || mid.toString()}`,
      meta: { trainer_id: trainerId ? trainerId.toString() : null },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

module.exports = { addMember, listMembers, updateMember, deleteMember, assignTrainer };
