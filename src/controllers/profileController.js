const { getCollection, toId, toResponse } = require('../db');
const bcrypt = require('bcryptjs');
const { uploadProfileImage, isCloudinaryConfigured } = require('../services/cloudinaryService');

async function getProfile(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const uid = toId(userId);
    if (!uid) return res.status(400).json({ detail: 'Invalid user' });

    const users = getCollection('users');
    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    if (!doc) return res.status(404).json({ detail: 'User not found' });

    const out = toResponse(doc);
    out.gym_name = doc.gym_id
      ? (await getCollection('gyms').findOne({ _id: doc.gym_id }))?.name
      : null;
    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const uid = toId(userId);
    if (!uid) return res.status(400).json({ detail: 'Invalid user' });

    const {
      name,
      phone,
      title,
      bio,
      address,
      city,
      state,
      country,
      timezone,
      language,
    } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ detail: 'Name is required and must be non-empty' });
    }

    const updates = {
      name: name.trim(),
      updated_at: new Date(),
    };

    if (phone !== undefined) updates.phone = String(phone).trim() || null;
    if (title !== undefined) updates.title = String(title).trim() || null;
    if (bio !== undefined) updates.bio = String(bio).trim() || null;
    if (address !== undefined) updates.address = String(address).trim() || null;
    if (city !== undefined) updates.city = String(city).trim() || null;
    if (state !== undefined) updates.state = String(state).trim() || null;
    if (country !== undefined) updates.country = String(country).trim() || null;
    if (timezone !== undefined) updates.timezone = String(timezone).trim() || null;
    if (language !== undefined) updates.language = String(language).trim() || null;

    const users = getCollection('users');
    await users.updateOne(
      { _id: uid },
      { $set: updates },
    );
    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    if (!doc) return res.status(404).json({ detail: 'User not found' });
    const out = toResponse(doc);
    out.gym_name = doc.gym_id
      ? (await getCollection('gyms').findOne({ _id: doc.gym_id }))?.name
      : null;
    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function updatePreferences(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const uid = toId(userId);
    if (!uid) return res.status(400).json({ detail: 'Invalid user' });

    const {
      theme,
      notifications_enabled,
      email_digest,
      product_updates,
      security_alerts,
      timezone,
      language,
      platform_name,
      support_email,
      support_phone,
      company_address,
    } = req.body;

    const preferences = {
      theme: theme || 'system',
      notifications_enabled: Boolean(notifications_enabled),
      email_digest: Boolean(email_digest),
      product_updates: Boolean(product_updates),
      security_alerts: Boolean(security_alerts),
      timezone: timezone || null,
      language: language || null,
      platform_name: platform_name || null,
      support_email: support_email || null,
      support_phone: support_phone || null,
      company_address: company_address || null,
    };

    const users = getCollection('users');
    await users.updateOne(
      { _id: uid },
      { $set: { preferences, updated_at: new Date() } },
    );

    const doc = await users.findOne({ _id: uid }, { projection: { hashed_password: 0 } });
    if (!doc) return res.status(404).json({ detail: 'User not found' });
    const out = toResponse(doc);
    out.gym_name = doc.gym_id
      ? (await getCollection('gyms').findOne({ _id: doc.gym_id }))?.name
      : null;
    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function uploadAvatar(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const uid = toId(userId);
    if (!uid) return res.status(400).json({ detail: 'Invalid user' });

    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ detail: 'Cloudinary is not configured' });
    }

    const { data_url } = req.body;
    if (!data_url || typeof data_url !== 'string') {
      return res.status(400).json({ detail: 'Image data is required' });
    }

    const users = getCollection('users');
    const user = await users.findOne({ _id: uid });
    if (!user) return res.status(404).json({ detail: 'User not found' });

    const publicId = `user_${uid.toString()}`;
    const upload = await uploadProfileImage({ dataUrl: data_url, publicId });

    await users.updateOne(
      { _id: uid },
      { $set: { profile_image_url: upload.url, updated_at: new Date() } },
    );

    res.json({ profile_image_url: upload.url });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ detail: 'Unauthorized' });
    const uid = toId(userId);
    if (!uid) return res.status(400).json({ detail: 'Invalid user' });

    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ detail: 'Current password and new password are required' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ detail: 'New password must be at least 6 characters' });
    }

    const users = getCollection('users');
    const user = await users.findOne({ _id: uid });
    if (!user) return res.status(404).json({ detail: 'User not found' });
    if (!user.hashed_password) {
      return res.status(400).json({ detail: 'Account uses social login; set password from account settings there.' });
    }
    const valid = bcrypt.compareSync(current_password, user.hashed_password);
    if (!valid) {
      return res.status(400).json({ detail: 'Current password is incorrect' });
    }
    const hashed = bcrypt.hashSync(new_password, 10);
    await users.updateOne(
      { _id: uid },
      { $set: { hashed_password: hashed, updated_at: new Date() } },
    );
    res.json({ detail: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, updateProfile, changePassword, updatePreferences, uploadAvatar };
