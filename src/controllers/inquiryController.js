const { getCollection, ObjectId, toId, toResponse, toResponseMany } = require('../db');

async function addInquiry(req, res, next) {
  try {
    const { name, email, message } = req.body;
    const gymId = req.user.gym_id;
    const gid = gymId ? toId(gymId) : null;
    if (!name || !message) {
      return res.status(400).json({ detail: 'Name and message are required' });
    }
    const inquiries = getCollection('inquiries');
    const { insertedId } = await inquiries.insertOne({
      gym_id: gid,
      name,
      email: email || null,
      message,
      created_at: new Date(),
    });
    const doc = await inquiries.findOne({ _id: insertedId });
    res.status(201).json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function listInquiries(req, res, next) {
  try {
    const docs = await getCollection('inquiries')
      .find({})
      .sort({ created_at: -1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

module.exports = { addInquiry, listInquiries };
