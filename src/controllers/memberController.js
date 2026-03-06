const { getCollection, ObjectId, toId, toResponse, toResponseMany } = require('../db');

async function addMember(req, res, next) {
  try {
    const { name, email, phone } = req.body;
    const gymId = req.user.gym_id;
    if (!gymId) {
      return res.status(400).json({ detail: 'User is not associated with a gym' });
    }
    if (!name) {
      return res.status(400).json({ detail: 'Name is required' });
    }
    const gid = toId(gymId);
    const members = getCollection('members');
    const { insertedId } = await members.insertOne({
      gym_id: gid,
      name,
      email: email || null,
      phone: phone || null,
      status: 'active',
      created_at: new Date(),
    });
    const doc = await members.findOne({ _id: insertedId });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    const gymId = req.user.gym_id;
    if (!gymId) return res.json([]);
    const gid = toId(gymId);
    const members = getCollection('members');
    const docs = await members.find({ gym_id: gid }).sort({ _id: 1 }).toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const { id } = req.params;
    const gymId = req.user.gym_id;
    const mid = toId(id);
    if (!mid) return res.status(404).json({ detail: 'Member not found' });
    const members = getCollection('members');
    const member = await members.findOne({ _id: mid, gym_id: toId(gymId) });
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
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function deleteMember(req, res, next) {
  try {
    const { id } = req.params;
    const gymId = req.user.gym_id;
    const mid = toId(id);
    if (!mid) return res.status(404).json({ detail: 'Member not found' });
    const members = getCollection('members');
    const result = await members.deleteOne({ _id: mid, gym_id: toId(gymId) });
    if (result.deletedCount === 0) return res.status(404).json({ detail: 'Member not found' });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { addMember, listMembers, updateMember, deleteMember };
