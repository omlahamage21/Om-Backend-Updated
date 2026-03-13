const { getCollection, toId, toResponse, toResponseMany } = require('../db');

async function listPublic(req, res, next) {
  try {
    const col = getCollection('testimonials');
    const docs = await col
      .find({})
      .sort({ sort_order: 1, created_at: -1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const col = getCollection('testimonials');
    const docs = await col
      .find({})
      .sort({ sort_order: 1, created_at: -1 })
      .toArray();
    res.json(toResponseMany(docs));
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { name, role, text, rating, image, sort_order } = req.body;
    if (!name || !text) {
      return res.status(400).json({ detail: 'Name and quote text are required' });
    }
    const col = getCollection('testimonials');
    const now = new Date();
    const doc = {
      name: String(name).trim(),
      role: role ? String(role).trim() : null,
      text: String(text).trim(),
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      image: image && String(image).trim() ? String(image).trim() : null,
      sort_order: typeof sort_order === 'number' ? sort_order : (parseInt(sort_order, 10) || 0),
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const tid = toId(id);
    if (!tid) return res.status(404).json({ detail: 'Testimonial not found' });
    const col = getCollection('testimonials');
    const existing = await col.findOne({ _id: tid });
    if (!existing) return res.status(404).json({ detail: 'Testimonial not found' });

    const { name, role, text, rating, image, sort_order } = req.body;
    const update = { updated_at: new Date() };
    if (name !== undefined) update.name = String(name).trim();
    if (role !== undefined) update.role = role ? String(role).trim() : null;
    if (text !== undefined) update.text = String(text).trim();
    if (rating !== undefined) update.rating = Math.min(5, Math.max(1, Number(rating) || 5));
    if (image !== undefined) update.image = image && String(image).trim() ? String(image).trim() : null;
    if (sort_order !== undefined) update.sort_order = typeof sort_order === 'number' ? sort_order : (parseInt(sort_order, 10) || 0);

    await col.updateOne({ _id: tid }, { $set: update });
    const doc = await col.findOne({ _id: tid });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const tid = toId(id);
    if (!tid) return res.status(404).json({ detail: 'Testimonial not found' });
    const col = getCollection('testimonials');
    const result = await col.deleteOne({ _id: tid });
    if (result.deletedCount === 0) return res.status(404).json({ detail: 'Testimonial not found' });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { listPublic, list, create, update, remove };
