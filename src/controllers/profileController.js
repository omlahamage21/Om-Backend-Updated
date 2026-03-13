const { getCollection, toId, toResponse } = require('../db');
const bcrypt = require('bcryptjs');

async function getProfile(req, res, next) {
  try {
    const out = { ...req.user };
    if (out.gym_id) {
      const gym = await getCollection('gyms').findOne({ _id: toId(out.gym_id) });
      out.gym_name = gym ? gym.name : null;
    } else {
      out.gym_name = null;
    }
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

    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ detail: 'Name is required and must be non-empty' });
    }

    const users = getCollection('users');
    await users.updateOne(
      { _id: uid },
      { $set: { name: name.trim(), updated_at: new Date() } },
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

module.exports = { getProfile, updateProfile, changePassword };
