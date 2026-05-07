const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { logAuditEvent } = require('../services/auditService');
const { uploadGymBusinessPhoto, uploadGymLogo, isCloudinaryConfigured } = require('../services/cloudinaryService');

const DEFAULT_PLAN = 'basic';
const DEFAULT_STATUS = 'active';
const DEFAULT_IS_VERIFIED = true;

function verifiedGymsFilter() {
  return {
    $and: [
      { $or: [{ is_verified: true }, { is_verified: { $exists: false } }] },
      { $or: [{ status: 'active' }, { status: { $exists: false } }, { status: null }] },
    ],
  };
}

function extractCityFromAddress(address) {
  if (!address || typeof address !== 'string') return null;
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  return parts[parts.length - 1];
}

function formatUptime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

function normalizeGym(doc) {
  if (!doc) return null;
  const out = toResponse(doc);
  if (!out.plan) out.plan = DEFAULT_PLAN;
  if (!out.status) out.status = DEFAULT_STATUS;
  if (out.is_verified === undefined) out.is_verified = DEFAULT_IS_VERIFIED;
  // Billing fields (used by gym_admin subscription UI)
  out.subscription_expiry = doc.subscription_expiry || null;
  out.subscription_status = doc.subscription_status || null;
  out.current_plan_id = doc.current_plan_id ? doc.current_plan_id.toString() : null;
  out.trial_started_at = doc.trial_started_at || null;
  out.trial_expires_at = doc.trial_expires_at || null;
  out.location = doc.location || null;
  out.business_photos = Array.isArray(doc.business_photos) ? doc.business_photos : [];
  const firstPhoto = Array.isArray(doc.business_photos) && doc.business_photos.length > 0 ? doc.business_photos[0] : null;
  out.logo_url = doc.logo_url || firstPhoto || null;
  out.schedule = doc.schedule || null;
  return out;
}

function defaultWeeklySchedule() {
  return {
    mon: { closed: false, open: '06:00', close: '22:00' },
    tue: { closed: false, open: '06:00', close: '22:00' },
    wed: { closed: false, open: '06:00', close: '22:00' },
    thu: { closed: false, open: '06:00', close: '22:00' },
    fri: { closed: false, open: '06:00', close: '22:00' },
    sat: { closed: false, open: '06:00', close: '22:00' },
    sun: { closed: false, open: '06:00', close: '22:00' },
  };
}

function normalizeScheduleFromGym(doc) {
  const weekly = doc?.schedule?.weekly || defaultWeeklySchedule();
  const closures = Array.isArray(doc?.schedule?.closures) ? doc.schedule.closures : [];
  return { weekly, closures };
}

async function createGym(req, res, next) {
  try {
    const { name, address, plan, status, subscription_expiry } = req.body;
    if (!name) {
      return res.status(400).json({ detail: 'Name is required' });
    }
    const gyms = getCollection('gyms');
    const createdById = req.user?.id ? toId(req.user.id) : null;
    const { insertedId } = await gyms.insertOne({
      name: name.trim(),
      address: address && address.trim() ? address.trim() : null,
      plan: plan || DEFAULT_PLAN,
      status: status || DEFAULT_STATUS,
      subscription_expiry: subscription_expiry ? new Date(subscription_expiry) : null,
      is_verified: false,
      verified_at: null,
      verified_by: null,
      created_by: createdById,
      created_at: new Date(),
    });
    const doc = await gyms.findOne({ _id: insertedId });
    res.status(201).json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

/** Public list for registration (member/trainer) — no auth, returns id & name only */
async function listGymsPublic(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const docs = await gyms
      .find(verifiedGymsFilter())
      .sort({ name: 1 })
      .project({ name: 1, address: 1, logo_url: 1, business_photos: 1 })
      .toArray();
    const result = docs.map((d) => ({
      id: d._id.toString(),
      name: d.name || 'Unnamed Gym',
      address: d.address || null,
      city: extractCityFromAddress(d.address),
      logo_url:
        d.logo_url ||
        (Array.isArray(d.business_photos) && d.business_photos.length > 0 ? d.business_photos[0] : null) ||
        null,
    }));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getPublicOverview(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const aiPlans = getCollection('ai_plans');

    const verifiedGyms = await gyms
      .find(verifiedGymsFilter())
      .sort({ verified_at: -1, created_at: -1, name: 1 })
      .toArray();

    const gymIds = verifiedGyms.map((g) => g._id);
    const memberCountsMap = {};
    let totalActiveMembers = 0;

    if (gymIds.length > 0) {
      const memberCounts = await members
        .aggregate([
          {
            $match: {
              gym_id: { $in: gymIds },
              $or: [{ status: 'active' }, { status: { $exists: false } }, { status: null }],
            },
          },
          { $group: { _id: '$gym_id', count: { $sum: 1 } } },
        ])
        .toArray();

      for (const row of memberCounts) {
        const key = row._id ? row._id.toString() : '';
        const count = Number(row.count) || 0;
        memberCountsMap[key] = count;
        totalActiveMembers += count;
      }
    }

    const cities = new Set();
    const verifiedGymsOut = verifiedGyms.map((gym) => {
      const id = gym._id.toString();
      const city = extractCityFromAddress(gym.address);
      if (city) cities.add(city);
      return {
        id,
        name: gym.name || 'Unnamed Gym',
        address: gym.address || null,
        city,
        logo_url:
          gym.logo_url ||
          (Array.isArray(gym.business_photos) && gym.business_photos.length > 0 ? gym.business_photos[0] : null) ||
          null,
        member_count: memberCountsMap[id] || 0,
        is_verified: true,
        verified_at: gym.verified_at || null,
      };
    });

    const aiPlansGenerated = await aiPlans.countDocuments({});
    const uptimeSeconds = Math.floor(process.uptime());

    res.json({
      stats: {
        gyms_onboarded: verifiedGymsOut.length,
        active_members: totalActiveMembers,
        ai_plans_generated: aiPlansGenerated,
        uptime_seconds: uptimeSeconds,
        uptime_display: formatUptime(uptimeSeconds),
      },
      coverage: {
        cities_count: cities.size,
        cities: Array.from(cities),
      },
      verified_gyms: verifiedGymsOut,
    });
  } catch (err) {
    next(err);
  }
}

async function listGyms(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const docs = await gyms.find({}).sort({ created_at: -1 }).toArray();
    const memberCounts = await members.aggregate([
      { $group: { _id: '$gym_id', count: { $sum: 1 } } },
    ]).toArray();
    const countMap = {};
    memberCounts.forEach((r) => { countMap[r._id ? r._id.toString() : ''] = r.count; });
    const result = docs.map((d) => {
      const out = normalizeGym(d);
      out.member_count = countMap[out.id] || 0;
      return out;
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function updateGym(req, res, next) {
  try {
    const { id } = req.params;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });

    const { name, address, plan, status, subscription_expiry, is_verified } = req.body;
    const update = {};
    if (name !== undefined) update.name = name.trim();
    if (address !== undefined) update.address = address && address.trim() ? address.trim() : null;
    if (plan !== undefined) update.plan = plan;
    if (status !== undefined) update.status = status;
    if (subscription_expiry !== undefined) update.subscription_expiry = subscription_expiry ? new Date(subscription_expiry) : null;
    if (is_verified !== undefined) {
      update.is_verified = is_verified;
      if (is_verified) {
        update.verified_at = new Date();
        update.verified_by = req.user?.id ? toId(req.user.id) : null;
      } else {
        update.verified_at = null;
        update.verified_by = null;
      }
    }
    if (Object.keys(update).length === 0) {
      return res.json(normalizeGym(gym));
    }
    await gyms.updateOne({ _id: gid }, { $set: update });
    const doc = await gyms.findOne({ _id: gid });
    res.json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

async function listPendingGyms(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const docs = await gyms
      // "Pending" includes unverified gyms that are not explicitly rejected.
      .find({ is_verified: false, $or: [{ rejected_at: { $exists: false } }, { rejected_at: null }] })
      .sort({ created_at: -1 })
      .toArray();
    const result = docs.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      address: d.address,
      city: extractCityFromAddress(d.address),
      plan: d.plan || DEFAULT_PLAN,
      status: d.status || DEFAULT_STATUS,
      created_at: d.created_at,
      created_by: d.created_by,
      created_by_name: d.created_by_name || null,
      created_by_email: d.created_by_email || null,
    }));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function listRejectedGyms(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const docs = await gyms
      .find({ is_verified: false, rejected_at: { $ne: null } })
      .sort({ rejected_at: -1, created_at: -1 })
      .toArray();
    const result = docs.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      address: d.address,
      city: extractCityFromAddress(d.address),
      plan: d.plan || DEFAULT_PLAN,
      status: d.status || DEFAULT_STATUS,
      created_at: d.created_at,
      created_by: d.created_by,
      created_by_name: d.created_by_name || null,
      created_by_email: d.created_by_email || null,
      rejection_reason: d.rejection_reason || null,
      rejected_at: d.rejected_at || null,
      rejected_by: d.rejected_by || null,
    }));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function verifyGym(req, res, next) {
  try {
    const { id } = req.params;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    
    const verifierId = req.user?.id ? toId(req.user.id) : null;
    await gyms.updateOne(
      { _id: gid },
      {
        $set: {
          is_verified: true,
          verified_at: new Date(),
          verified_by: verifierId,
        },
      }
    );
    const doc = await gyms.findOne({ _id: gid });
    res.json({
      message: `Gym "${doc.name}" has been verified successfully`,
      gym: normalizeGym(doc),
    });
  } catch (err) {
    next(err);
  }
}

async function rejectGym(req, res, next) {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    
    await gyms.updateOne(
      { _id: gid },
      {
        $set: {
          is_verified: false,
          rejection_reason: reason || 'Rejected by admin',
          rejected_at: new Date(),
          rejected_by: req.user?.id ? toId(req.user.id) : null,
        },
      }
    );
    const doc = await gyms.findOne({ _id: gid });
    res.json({
      message: `Gym "${doc.name}" has been rejected`,
      gym: normalizeGym(doc),
    });
  } catch (err) {
    next(err);
  }
}

async function getDashboard(req, res, next) {
  try {
    const gymId = req.user.gym_id;
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const memberships = getCollection('memberships');
    const payments = getCollection('payments');
    const users = getCollection('users');

    const totalGyms = await gyms.countDocuments();
    const pendingGymsCount = await gyms.countDocuments({ is_verified: false });
    const verifiedGymsCount = await gyms.countDocuments({ is_verified: true });

    let totalMembers, totalPayments, activeMemberships;
    let totalTrainers = 0;
    let pendingApprovals = 0;
    let revenue_by_day = [];
    if (gymId) {
      const gid = toId(gymId);
      totalMembers = await members.countDocuments({ gym_id: gid });
      totalTrainers = await users.countDocuments({ role: 'trainer', gym_id: gid, is_active: { $ne: false } });
      pendingApprovals = await users.countDocuments({
        role: { $in: ['trainer', 'member'] },
        gym_id: gid,
        approval_status: { $in: ['pending', null] },
        is_active: { $ne: false },
      });
      const paymentDocs = await payments
        .aggregate([
          { $lookup: { from: 'members', localField: 'member_id', foreignField: '_id', as: 'm' } },
          { $unwind: '$m' },
          { $match: { 'm.gym_id': gid } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .toArray();
      totalPayments = paymentDocs[0]?.total ?? 0;

      // Revenue trend (last 14 days)
      const start = new Date();
      start.setDate(start.getDate() - 13);
      start.setHours(0, 0, 0, 0);
      const revenueRows = await payments
        .aggregate([
          { $lookup: { from: 'members', localField: 'member_id', foreignField: '_id', as: 'm' } },
          { $unwind: '$m' },
          { $match: { 'm.gym_id': gid, created_at: { $gte: start } } },
          {
            $group: {
              _id: {
                y: { $year: '$created_at' },
                m: { $month: '$created_at' },
                d: { $dayOfMonth: '$created_at' },
              },
              total: { $sum: '$amount' },
            },
          },
          { $sort: { '_id.y': 1, '_id.m': 1, '_id.d': 1 } },
        ])
        .toArray();
      const map = new Map();
      revenueRows.forEach((r) => {
        const key = `${r._id.y}-${String(r._id.m).padStart(2, '0')}-${String(r._id.d).padStart(2, '0')}`;
        map.set(key, r.total || 0);
      });
      const series = [];
      for (let i = 0; i < 14; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        series.push({ date: key, total: Number(map.get(key) || 0) });
      }
      revenue_by_day = series;

      const memberIds = await members.find({ gym_id: gid }).project({ _id: 1 }).toArray();
      const ids = memberIds.map((m) => m._id);
      activeMemberships = await memberships.countDocuments({ member_id: { $in: ids } });
    } else {
      totalMembers = await members.countDocuments();
      const paymentDocs = await payments
        .aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }])
        .toArray();
      totalPayments = paymentDocs[0]?.total ?? 0;
      activeMemberships = await memberships.countDocuments();
    }

    res.json({
      total_members: totalMembers,
      total_gyms: totalGyms,
      verified_gyms: verifiedGymsCount,
      pending_gyms: pendingGymsCount,
      total_payments: totalPayments,
      active_memberships: activeMemberships,
      total_trainers: totalTrainers,
      pending_approvals: pendingApprovals,
      revenue_by_day,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyGym(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    res.json(normalizeGym(gym));
  } catch (err) {
    next(err);
  }
}

async function updateMyGym(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });

    const { name, address, lat, lng } = req.body || {};
    const update = { updated_at: new Date() };
    if (name !== undefined) update.name = String(name).trim();
    if (address !== undefined) update.address = address && String(address).trim() ? String(address).trim() : null;
    if (lat !== undefined || lng !== undefined) {
      const nextLat = lat !== undefined ? Number(lat) : Number(gym.location?.lat);
      const nextLng = lng !== undefined ? Number(lng) : Number(gym.location?.lng);
      if (!Number.isNaN(nextLat) && !Number.isNaN(nextLng)) {
        update.location = { lat: nextLat, lng: nextLng };
      }
    }

    const changed = Object.keys(update).filter((k) => k !== 'updated_at');
    if (changed.length === 0) return res.json(normalizeGym(gym));

    await gyms.updateOne({ _id: gid }, { $set: update });
    const doc = await gyms.findOne({ _id: gid });

    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym.update_my_gym',
      entity_type: 'gym',
      entity_id: gid.toString(),
      gym_id: gid.toString(),
      summary: `Updated gym profile (${changed.join(', ')})`,
      meta: { changed },
    });

    res.json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

async function getGymSchedule(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const doc = await gyms.findOne({ _id: gid }, { projection: { schedule: 1, name: 1 } });
    if (!doc) return res.status(404).json({ detail: 'Gym not found' });
    res.json({ gym_id: gid.toString(), gym_name: doc.name || null, schedule: normalizeScheduleFromGym(doc) });
  } catch (err) {
    next(err);
  }
}

async function updateGymSchedule(req, res, next) {
  try {
    const gyms = getCollection('gyms');
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const existing = await gyms.findOne({ _id: gid }, { projection: { name: 1 } });
    if (!existing) return res.status(404).json({ detail: 'Gym not found' });

    const weekly = req.body?.weekly || defaultWeeklySchedule();
    const closures = Array.isArray(req.body?.closures) ? req.body.closures : [];
    const now = new Date();
    await gyms.updateOne({ _id: gid }, { $set: { schedule: { weekly, closures }, updated_at: now } });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym.schedule.update',
      entity_type: 'gym',
      entity_id: gid.toString(),
      gym_id: gid.toString(),
      summary: `Updated gym schedule (${existing.name || gid.toString()})`,
      meta: { closures_count: closures.length },
    });
    const doc = await gyms.findOne({ _id: gid }, { projection: { schedule: 1, name: 1 } });
    res.json({ gym_id: gid.toString(), gym_name: doc?.name || null, schedule: normalizeScheduleFromGym(doc) });
  } catch (err) {
    next(err);
  }
}

async function addMyGymPhoto(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });

    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ detail: 'Cloudinary is not configured' });
    }

    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });

    const { data_url } = req.body || {};
    if (!data_url || typeof data_url !== 'string') {
      return res.status(400).json({ detail: 'Image data is required' });
    }

    const existing = Array.isArray(gym.business_photos) ? gym.business_photos : [];
    if (existing.length >= 10) {
      return res.status(400).json({ detail: 'Maximum 10 business photos allowed' });
    }

    const publicId = `gym_${gid.toString()}_${Date.now()}`;
    const upload = await uploadGymBusinessPhoto({ dataUrl: data_url, publicId });
    const nextPhotos = [...existing, upload.url];

    await gyms.updateOne({ _id: gid }, { $set: { business_photos: nextPhotos, updated_at: new Date() } });
    const doc = await gyms.findOne({ _id: gid });

    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym.business_photos.add',
      entity_type: 'gym',
      entity_id: gid.toString(),
      gym_id: gid.toString(),
      summary: 'Added gym business photo',
      meta: { count: nextPhotos.length },
    });

    res.json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteMyGymPhoto(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const index = Number(req.params.index);
    if (Number.isNaN(index) || index < 0) return res.status(400).json({ detail: 'Invalid index' });

    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });

    const existing = Array.isArray(gym.business_photos) ? gym.business_photos : [];
    if (index >= existing.length) return res.status(400).json({ detail: 'Invalid index' });
    const nextPhotos = existing.filter((_, i) => i !== index);

    await gyms.updateOne({ _id: gid }, { $set: { business_photos: nextPhotos, updated_at: new Date() } });
    const doc = await gyms.findOne({ _id: gid });

    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym.business_photos.delete',
      entity_type: 'gym',
      entity_id: gid.toString(),
      gym_id: gid.toString(),
      summary: 'Removed gym business photo',
      meta: { index, count: nextPhotos.length },
    });

    res.json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

async function updateMyGymLogo(req, res, next) {
  try {
    const gid = req.user?.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });

    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ detail: 'Cloudinary is not configured' });
    }

    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });

    const { data_url } = req.body || {};
    if (!data_url || typeof data_url !== 'string') {
      return res.status(400).json({ detail: 'Image data is required' });
    }

    const publicId = `gym_logo_${gid.toString()}`;
    const upload = await uploadGymLogo({ dataUrl: data_url, publicId });

    await gyms.updateOne({ _id: gid }, { $set: { logo_url: upload.url, updated_at: new Date() } });
    const doc = await gyms.findOne({ _id: gid });

    await logAuditEvent({
      req,
      actor: req.user,
      action: 'gym.logo.update',
      entity_type: 'gym',
      entity_id: gid.toString(),
      gym_id: gid.toString(),
      summary: 'Updated gym logo',
    });

    res.json(normalizeGym(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteGym(req, res, next) {
  try {
    const { id } = req.params;
    const gid = toId(id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const gym = await gyms.findOne({ _id: gid });
    if (!gym) return res.status(404).json({ detail: 'Gym not found' });
    await gyms.deleteOne({ _id: gid });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function getGymById(req, res, next) {
  try {
    const gid = toId(req.params.id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const members = getCollection('members');
    const doc = await gyms.findOne({ _id: gid });
    if (!doc) return res.status(404).json({ detail: 'Gym not found' });
    const memberCount = await members.countDocuments({ gym_id: gid });
    const out = normalizeGym(doc);
    out.member_count = memberCount;
    res.json(out);
  } catch (err) {
    next(err);
  }
}

/** Subscription checkout orders (Razorpay) for gym admins of this gym — master admin only. */
async function listGymRazorpayOrders(req, res, next) {
  try {
    const gid = toId(req.params.id);
    if (!gid) return res.status(404).json({ detail: 'Gym not found' });
    const gyms = getCollection('gyms');
    const exists = await gyms.findOne({ _id: gid }, { projection: { _id: 1 } });
    if (!exists) return res.status(404).json({ detail: 'Gym not found' });
    const users = getCollection('users');
    const gymAdmins = await users
      .find({ gym_id: gid, role: 'gym_admin' })
      .project({ _id: 1 })
      .toArray();
    const userIds = gymAdmins.map((u) => u._id);
    if (userIds.length === 0) {
      return res.json([]);
    }
    const ordersCol = getCollection('razorpay_orders');
    const docs = await ordersCol
      .find({ user_id: { $in: userIds } })
      .sort({ created_at: -1 })
      .limit(100)
      .toArray();
    res.json(
      docs.map((d) => ({
        id: d._id.toString(),
        order_id: d.order_id,
        amount: d.amount,
        currency: d.currency || 'INR',
        status: d.status,
        plan_id: d.plan_id ? d.plan_id.toString() : null,
        payment_id: d.payment_id || null,
        created_at: d.created_at,
        paid_at: d.paid_at || null,
        billing_mode: d.billing_mode || null,
        duration_months: d.duration_months ?? null,
        duration_days: d.duration_days ?? null,
      })),
    );
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createGym,
  listGyms,
  listGymsPublic,
  getPublicOverview,
  updateGym,
  getDashboard,
  getMyGym,
  updateMyGym,
  getGymSchedule,
  updateGymSchedule,
  addMyGymPhoto,
  updateMyGymLogo,
  deleteMyGymPhoto,
  deleteGym,
  listPendingGyms,
  listRejectedGyms,
  verifyGym,
  rejectGym,
  getGymById,
  listGymRazorpayOrders,
};
