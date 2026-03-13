const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { PROTECTED_MASTER_EMAIL } = require('../constants');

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

module.exports = { listUsers, updateUser, deleteUser };
