const { getCollection, toId, toResponse, toResponseMany } = require('../db');
const { logAuditEvent } = require('../services/auditService');

function buildTextSearch(q, fields) {
  if (!q || !String(q).trim()) return null;
  const needle = String(q).trim();
  return { $or: fields.map((f) => ({ [f]: { $regex: needle, $options: 'i' } })) };
}

function withPagination(query) {
  const limit = Math.min(Number(query.limit) || 50, 200);
  const offset = Math.max(Number(query.offset) || 0, 0);
  return { limit, offset };
}

async function listGeneric({ collection, req, searchableFields, statusField }) {
  const { q, status, type, indexable, tag } = req.query || {};
  const filter = {};
  if (status && statusField) {
    // allow "active/inactive" mappings for boolean fields
    if (statusField === 'is_active' || statusField === 'is_enabled') {
      if (status === 'active') filter[statusField] = true;
      else if (status === 'inactive') filter[statusField] = false;
      else filter[statusField] = status;
    } else {
      filter[statusField] = status;
    }
  } else if (status) {
    filter.status = status;
  }
  if (type) filter.type = type;
  if (indexable !== undefined) filter.indexable = indexable;
  if (tag && String(tag).trim()) filter.tags = String(tag).trim();

  const qFilter = buildTextSearch(q, searchableFields);
  if (qFilter) Object.assign(filter, qFilter);

  const col = getCollection(collection);
  const { limit, offset } = withPagination(req.query || {});
  const [items, total] = await Promise.all([
    col.find(filter).sort({ updated_at: -1, created_at: -1 }).skip(offset).limit(limit).toArray(),
    col.countDocuments(filter),
  ]);
  return { items: toResponseMany(items), total, limit, offset };
}

async function overview(req, res, next) {
  try {
    const cols = [
      'website_pages',
      'website_menus',
      'website_content_blocks',
      'website_media_assets',
      'website_seo',
      'website_blog_posts',
      'website_promotions',
      'website_forms',
      'website_brand_assets',
      'website_integrations',
      'website_analytics',
    ];
    const db = {};
    const pages = getCollection('website_pages');
    const blog = getCollection('website_blog_posts');
    const promos = getCollection('website_promotions');
    const menus = getCollection('website_menus');
    const content = getCollection('website_content_blocks');
    const integrations = getCollection('website_integrations');
    const analytics = getCollection('website_analytics');
    const seo = getCollection('website_seo');
    const media = getCollection('website_media_assets');
    const forms = getCollection('website_forms');
    const brand = getCollection('website_brand_assets');

    const [
      _counts,
      pagesTotal,
      pagesPublished,
      pagesDraft,
      blogTotal,
      blogPublished,
      blogDraft,
      promosTotal,
      promosActive,
      promosInactive,
      menusTotal,
      menusActive,
      contentTotal,
      contentActive,
      integrationsTotal,
      integrationsEnabled,
      analyticsTotal,
      analyticsEnabled,
      seoTotal,
      mediaTotal,
      formsTotal,
      brandTotal,
    ] = await Promise.all([
      Promise.all(
        cols.map(async (c) => {
          const count = await getCollection(c).countDocuments({});
          return [c, count];
        })
      ),
      pages.countDocuments({}),
      pages.countDocuments({ status: 'published' }),
      pages.countDocuments({ status: 'draft' }),
      blog.countDocuments({}),
      blog.countDocuments({ status: 'published' }),
      blog.countDocuments({ status: 'draft' }),
      promos.countDocuments({}),
      promos.countDocuments({ is_active: true }),
      promos.countDocuments({ is_active: false }),
      menus.countDocuments({}),
      menus.countDocuments({ is_active: true }),
      content.countDocuments({}),
      content.countDocuments({ is_active: true }),
      integrations.countDocuments({}),
      integrations.countDocuments({ is_enabled: true }),
      analytics.countDocuments({}),
      analytics.countDocuments({ is_enabled: true }),
      seo.countDocuments({}),
      media.countDocuments({}),
      forms.countDocuments({}),
      brand.countDocuments({}),
    ]);

    _counts.forEach(([k, v]) => {
      db[k] = v;
    });

    const seoCoverage = pagesTotal > 0 ? Math.min(1, seoTotal / pagesTotal) : 0;

    res.json({
      counts: db,
      kpis: {
        pages: { total: pagesTotal, published: pagesPublished, draft: pagesDraft },
        blog: { total: blogTotal, published: blogPublished, draft: blogDraft },
        promotions: { total: promosTotal, active: promosActive, inactive: promosInactive },
        menus: { total: menusTotal, active: menusActive },
        content: { total: contentTotal, active: contentActive },
        integrations: { total: integrationsTotal, enabled: integrationsEnabled },
        analytics: { total: analyticsTotal, enabled: analyticsEnabled },
        seo: { total: seoTotal, coverage_ratio: seoCoverage },
        media: { total: mediaTotal },
        forms: { total: formsTotal },
        branding: { total: brandTotal },
      },
      generated_at: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
}

// Pages
async function listPages(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_pages',
      req,
      searchableFields: ['title', 'slug', 'layout'],
      statusField: 'status',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createPage(req, res, next) {
  try {
    const { title, slug, status, layout, sections_json } = req.body || {};
    const col = getCollection('website_pages');
    const now = new Date();
    const doc = {
      title,
      slug,
      status: status || 'draft',
      layout: layout || null,
      sections_json: sections_json || null,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.page.create',
      entity_type: 'website_page',
      entity_id: insertedId.toString(),
      summary: `Created page ${slug}`,
      meta: { status: doc.status },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updatePage(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Page not found' });
    const col = getCollection('website_pages');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Page not found' });
    const { title, slug, status, layout, sections_json } = req.body || {};
    const update = { updated_at: new Date() };
    if (title !== undefined) update.title = title;
    if (slug !== undefined) update.slug = slug;
    if (status !== undefined) update.status = status;
    if (layout !== undefined) update.layout = layout || null;
    if (sections_json !== undefined) update.sections_json = sections_json || null;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.page.update',
      entity_type: 'website_page',
      entity_id: id.toString(),
      summary: `Updated page ${doc?.slug || id.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deletePage(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Page not found' });
    const col = getCollection('website_pages');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Page not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.page.delete',
      entity_type: 'website_page',
      entity_id: id.toString(),
      summary: `Deleted page ${existing.slug || id.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Menus
async function listMenus(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_menus',
      req,
      searchableFields: ['name', 'location', 'items_json'],
      statusField: 'is_active',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createMenu(req, res, next) {
  try {
    const { location, name, items_json, is_active } = req.body || {};
    const col = getCollection('website_menus');
    const now = new Date();
    const doc = {
      location: location || 'header',
      name,
      items_json,
      is_active: is_active !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.menu.create',
      entity_type: 'website_menu',
      entity_id: insertedId.toString(),
      summary: `Created menu ${name}`,
      meta: { location: doc.location, is_active: doc.is_active },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateMenu(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Menu not found' });
    const col = getCollection('website_menus');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Menu not found' });
    const { location, name, items_json, is_active } = req.body || {};
    const update = { updated_at: new Date() };
    if (location !== undefined) update.location = location;
    if (name !== undefined) update.name = name;
    if (items_json !== undefined) update.items_json = items_json;
    if (is_active !== undefined) update.is_active = is_active;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.menu.update',
      entity_type: 'website_menu',
      entity_id: id.toString(),
      summary: `Updated menu ${doc?.name || id.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteMenu(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Menu not found' });
    const col = getCollection('website_menus');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Menu not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.menu.delete',
      entity_type: 'website_menu',
      entity_id: id.toString(),
      summary: `Deleted menu ${existing.name || id.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Content blocks
async function listContent(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_content_blocks',
      req,
      searchableFields: ['key', 'label', 'value', 'type'],
      statusField: 'is_active',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createContent(req, res, next) {
  try {
    const { key, label, value, type, is_active } = req.body || {};
    const col = getCollection('website_content_blocks');
    const exists = await col.findOne({ key: String(key).trim() });
    if (exists) return res.status(409).json({ detail: 'Content key already exists' });
    const now = new Date();
    const doc = {
      key: String(key).trim(),
      label: label || null,
      value: value || null,
      type: type || 'text',
      is_active: is_active !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.content.create',
      entity_type: 'website_content',
      entity_id: insertedId.toString(),
      summary: `Created content key ${doc.key}`,
      meta: { type: doc.type, is_active: doc.is_active },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateContent(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Content not found' });
    const col = getCollection('website_content_blocks');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Content not found' });
    const { key, label, value, type, is_active } = req.body || {};
    const update = { updated_at: new Date() };
    if (key !== undefined) {
      const k = String(key).trim();
      const other = await col.findOne({ key: k, _id: { $ne: id } });
      if (other) return res.status(409).json({ detail: 'Content key already exists' });
      update.key = k;
    }
    if (label !== undefined) update.label = label || null;
    if (value !== undefined) update.value = value || null;
    if (type !== undefined) update.type = type;
    if (is_active !== undefined) update.is_active = is_active;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.content.update',
      entity_type: 'website_content',
      entity_id: id.toString(),
      summary: `Updated content key ${doc?.key || id.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteContent(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Content not found' });
    const col = getCollection('website_content_blocks');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Content not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.content.delete',
      entity_type: 'website_content',
      entity_id: id.toString(),
      summary: `Deleted content key ${existing.key || id.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Media
async function listMedia(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_media_assets',
      req,
      searchableFields: ['name', 'url', 'kind'],
      statusField: null,
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createMedia(req, res, next) {
  try {
    const { name, url, kind, tags } = req.body || {};
    const col = getCollection('website_media_assets');
    const now = new Date();
    const doc = {
      name,
      url,
      kind: kind || 'image',
      tags: Array.isArray(tags) ? tags : [],
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.media.create',
      entity_type: 'website_media',
      entity_id: insertedId.toString(),
      summary: `Added media ${name}`,
      meta: { kind: doc.kind, tags_count: doc.tags.length },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateMedia(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Media not found' });
    const col = getCollection('website_media_assets');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Media not found' });
    const { name, url, kind, tags } = req.body || {};
    const update = { updated_at: new Date() };
    if (name !== undefined) update.name = name;
    if (url !== undefined) update.url = url;
    if (kind !== undefined) update.kind = kind;
    if (tags !== undefined) update.tags = Array.isArray(tags) ? tags : [];
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.media.update',
      entity_type: 'website_media',
      entity_id: id.toString(),
      summary: `Updated media ${doc?.name || id.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteMedia(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Media not found' });
    const col = getCollection('website_media_assets');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Media not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.media.delete',
      entity_type: 'website_media',
      entity_id: id.toString(),
      summary: `Deleted media ${existing.name || id.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// SEO
async function listSeo(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_seo',
      req,
      searchableFields: ['path', 'title', 'description'],
      statusField: null,
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createSeo(req, res, next) {
  try {
    const {
      path,
      title,
      description,
      canonical_url,
      og_title,
      og_description,
      og_type,
      og_image_url,
      twitter_card,
      twitter_title,
      twitter_description,
      twitter_image_url,
      robots_directives,
      schema_json,
      keywords,
      indexable,
    } = req.body || {};
    const col = getCollection('website_seo');
    const exists = await col.findOne({ path: String(path).trim() });
    if (exists) return res.status(409).json({ detail: 'SEO entry for this path already exists' });
    const now = new Date();
    const doc = {
      path: String(path).trim(),
      title: title || null,
      description: description || null,
      canonical_url: canonical_url || null,
      og_title: og_title || null,
      og_description: og_description || null,
      og_type: og_type || null,
      og_image_url: og_image_url || null,
      twitter_card: twitter_card || 'summary_large_image',
      twitter_title: twitter_title || null,
      twitter_description: twitter_description || null,
      twitter_image_url: twitter_image_url || null,
      robots_directives: Array.isArray(robots_directives) ? robots_directives : [],
      schema_json: schema_json || null,
      keywords: Array.isArray(keywords) ? keywords : [],
      indexable: indexable !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.seo.create',
      entity_type: 'website_seo',
      entity_id: insertedId.toString(),
      summary: `Created SEO metadata for ${doc.path}`,
      meta: { indexable: doc.indexable, keywords_count: doc.keywords.length },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateSeo(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'SEO entry not found' });
    const col = getCollection('website_seo');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'SEO entry not found' });
    const {
      path,
      title,
      description,
      canonical_url,
      og_title,
      og_description,
      og_type,
      og_image_url,
      twitter_card,
      twitter_title,
      twitter_description,
      twitter_image_url,
      robots_directives,
      schema_json,
      keywords,
      indexable,
    } = req.body || {};
    const update = { updated_at: new Date() };
    if (path !== undefined) {
      const p = String(path).trim();
      const other = await col.findOne({ path: p, _id: { $ne: id } });
      if (other) return res.status(409).json({ detail: 'SEO entry for this path already exists' });
      update.path = p;
    }
    if (title !== undefined) update.title = title || null;
    if (description !== undefined) update.description = description || null;
    if (canonical_url !== undefined) update.canonical_url = canonical_url || null;
    if (og_title !== undefined) update.og_title = og_title || null;
    if (og_description !== undefined) update.og_description = og_description || null;
    if (og_type !== undefined) update.og_type = og_type || null;
    if (og_image_url !== undefined) update.og_image_url = og_image_url || null;
    if (twitter_card !== undefined) update.twitter_card = twitter_card || 'summary_large_image';
    if (twitter_title !== undefined) update.twitter_title = twitter_title || null;
    if (twitter_description !== undefined) update.twitter_description = twitter_description || null;
    if (twitter_image_url !== undefined) update.twitter_image_url = twitter_image_url || null;
    if (robots_directives !== undefined) update.robots_directives = Array.isArray(robots_directives) ? robots_directives : [];
    if (schema_json !== undefined) update.schema_json = schema_json || null;
    if (keywords !== undefined) update.keywords = Array.isArray(keywords) ? keywords : [];
    if (indexable !== undefined) update.indexable = indexable;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.seo.update',
      entity_type: 'website_seo',
      entity_id: id.toString(),
      summary: `Updated SEO metadata for ${doc?.path || id.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteSeo(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'SEO entry not found' });
    const col = getCollection('website_seo');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'SEO entry not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.seo.delete',
      entity_type: 'website_seo',
      entity_id: id.toString(),
      summary: `Deleted SEO metadata for ${existing.path || id.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Blog
async function listBlog(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_blog_posts',
      req,
      searchableFields: ['title', 'slug', 'excerpt', 'content'],
      statusField: 'status',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createBlog(req, res, next) {
  try {
    const { title, slug, excerpt, content, status, tags } = req.body || {};
    const col = getCollection('website_blog_posts');
    const exists = await col.findOne({ slug: String(slug).trim() });
    if (exists) return res.status(409).json({ detail: 'Blog slug already exists' });
    const now = new Date();
    const st = status || 'draft';
    const doc = {
      title,
      slug: String(slug).trim(),
      excerpt: excerpt || null,
      content,
      status: st,
      tags: Array.isArray(tags) ? tags : [],
      published_at: st === 'published' ? now : null,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.blog.create',
      entity_type: 'website_blog',
      entity_id: insertedId.toString(),
      summary: `Created blog post ${doc.slug}`,
      meta: { status: doc.status, tags_count: doc.tags.length },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateBlog(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Blog post not found' });
    const col = getCollection('website_blog_posts');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Blog post not found' });
    const { title, slug, excerpt, content, status, tags } = req.body || {};
    const update = { updated_at: new Date() };
    if (slug !== undefined) {
      const s = String(slug).trim();
      const other = await col.findOne({ slug: s, _id: { $ne: id } });
      if (other) return res.status(409).json({ detail: 'Blog slug already exists' });
      update.slug = s;
    }
    if (title !== undefined) update.title = title;
    if (excerpt !== undefined) update.excerpt = excerpt || null;
    if (content !== undefined) update.content = content;
    if (tags !== undefined) update.tags = Array.isArray(tags) ? tags : [];
    if (status !== undefined) {
      update.status = status;
      if (status === 'published' && !existing.published_at) update.published_at = new Date();
      if (status === 'draft') update.published_at = null;
    }
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.blog.update',
      entity_type: 'website_blog',
      entity_id: id.toString(),
      summary: `Updated blog post ${doc?.slug || id.toString()}`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteBlog(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Blog post not found' });
    const col = getCollection('website_blog_posts');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Blog post not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.blog.delete',
      entity_type: 'website_blog',
      entity_id: id.toString(),
      summary: `Deleted blog post ${existing.slug || id.toString()}`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Promotions
async function listPromotions(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_promotions',
      req,
      searchableFields: ['title', 'placement', 'message', 'cta_label', 'cta_url'],
      statusField: 'is_active',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createPromotion(req, res, next) {
  try {
    const { title, placement, message, cta_label, cta_url, start_at, end_at, is_active } = req.body || {};
    const col = getCollection('website_promotions');
    const now = new Date();
    const doc = {
      title,
      placement: placement || 'global',
      message,
      cta_label: cta_label || null,
      cta_url: cta_url || null,
      start_at: start_at ? new Date(start_at) : null,
      end_at: end_at ? new Date(end_at) : null,
      is_active: is_active !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.promo.create',
      entity_type: 'website_promo',
      entity_id: insertedId.toString(),
      summary: `Created promotion "${title}"`,
      meta: { placement: doc.placement, is_active: doc.is_active },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updatePromotion(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Promotion not found' });
    const col = getCollection('website_promotions');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Promotion not found' });
    const { title, placement, message, cta_label, cta_url, start_at, end_at, is_active } = req.body || {};
    const update = { updated_at: new Date() };
    if (title !== undefined) update.title = title;
    if (placement !== undefined) update.placement = placement;
    if (message !== undefined) update.message = message;
    if (cta_label !== undefined) update.cta_label = cta_label || null;
    if (cta_url !== undefined) update.cta_url = cta_url || null;
    if (start_at !== undefined) update.start_at = start_at ? new Date(start_at) : null;
    if (end_at !== undefined) update.end_at = end_at ? new Date(end_at) : null;
    if (is_active !== undefined) update.is_active = is_active;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.promo.update',
      entity_type: 'website_promo',
      entity_id: id.toString(),
      summary: `Updated promotion "${doc?.title || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deletePromotion(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Promotion not found' });
    const col = getCollection('website_promotions');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Promotion not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.promo.delete',
      entity_type: 'website_promo',
      entity_id: id.toString(),
      summary: `Deleted promotion "${existing.title || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Forms
async function listForms(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_forms',
      req,
      searchableFields: ['name', 'key', 'fields_json'],
      statusField: 'is_active',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createForm(req, res, next) {
  try {
    const { name, key, fields_json, is_active } = req.body || {};
    const col = getCollection('website_forms');
    const exists = await col.findOne({ key: String(key).trim() });
    if (exists) return res.status(409).json({ detail: 'Form key already exists' });
    const now = new Date();
    const doc = {
      name,
      key: String(key).trim(),
      fields_json,
      is_active: is_active !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.form.create',
      entity_type: 'website_form',
      entity_id: insertedId.toString(),
      summary: `Created form "${doc.key}"`,
      meta: { is_active: doc.is_active },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateForm(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Form not found' });
    const col = getCollection('website_forms');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Form not found' });
    const { name, key, fields_json, is_active } = req.body || {};
    const update = { updated_at: new Date() };
    if (key !== undefined) {
      const k = String(key).trim();
      const other = await col.findOne({ key: k, _id: { $ne: id } });
      if (other) return res.status(409).json({ detail: 'Form key already exists' });
      update.key = k;
    }
    if (name !== undefined) update.name = name;
    if (fields_json !== undefined) update.fields_json = fields_json;
    if (is_active !== undefined) update.is_active = is_active;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.form.update',
      entity_type: 'website_form',
      entity_id: id.toString(),
      summary: `Updated form "${doc?.key || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteForm(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Form not found' });
    const col = getCollection('website_forms');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Form not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.form.delete',
      entity_type: 'website_form',
      entity_id: id.toString(),
      summary: `Deleted form "${existing.key || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Brand assets
async function listBrand(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_brand_assets',
      req,
      searchableFields: ['name', 'kind', 'url', 'notes'],
      statusField: null,
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createBrand(req, res, next) {
  try {
    const { name, kind, url, notes } = req.body || {};
    const col = getCollection('website_brand_assets');
    const now = new Date();
    const doc = {
      name,
      kind: kind || 'other',
      url: url || null,
      notes: notes || null,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.brand.create',
      entity_type: 'website_brand',
      entity_id: insertedId.toString(),
      summary: `Added brand asset "${name}"`,
      meta: { kind: doc.kind },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateBrand(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Brand asset not found' });
    const col = getCollection('website_brand_assets');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Brand asset not found' });
    const { name, kind, url, notes } = req.body || {};
    const update = { updated_at: new Date() };
    if (name !== undefined) update.name = name;
    if (kind !== undefined) update.kind = kind;
    if (url !== undefined) update.url = url || null;
    if (notes !== undefined) update.notes = notes || null;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.brand.update',
      entity_type: 'website_brand',
      entity_id: id.toString(),
      summary: `Updated brand asset "${doc?.name || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteBrand(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Brand asset not found' });
    const col = getCollection('website_brand_assets');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Brand asset not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.brand.delete',
      entity_type: 'website_brand',
      entity_id: id.toString(),
      summary: `Deleted brand asset "${existing.name || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Integrations
async function listIntegrations(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_integrations',
      req,
      searchableFields: ['provider', 'name', 'config_json'],
      statusField: 'is_enabled',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createIntegration(req, res, next) {
  try {
    const { provider, name, config_json, is_enabled } = req.body || {};
    const col = getCollection('website_integrations');
    const now = new Date();
    const doc = {
      provider,
      name,
      config_json: config_json || null,
      is_enabled: is_enabled !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.integration.create',
      entity_type: 'website_integration',
      entity_id: insertedId.toString(),
      summary: `Created integration "${provider}"`,
      meta: { is_enabled: doc.is_enabled },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateIntegration(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Integration not found' });
    const col = getCollection('website_integrations');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Integration not found' });
    const { provider, name, config_json, is_enabled } = req.body || {};
    const update = { updated_at: new Date() };
    if (provider !== undefined) update.provider = provider;
    if (name !== undefined) update.name = name;
    if (config_json !== undefined) update.config_json = config_json || null;
    if (is_enabled !== undefined) update.is_enabled = is_enabled;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.integration.update',
      entity_type: 'website_integration',
      entity_id: id.toString(),
      summary: `Updated integration "${doc?.provider || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteIntegration(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Integration not found' });
    const col = getCollection('website_integrations');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Integration not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.integration.delete',
      entity_type: 'website_integration',
      entity_id: id.toString(),
      summary: `Deleted integration "${existing.provider || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Analytics/tracking settings
async function listAnalytics(req, res, next) {
  try {
    const out = await listGeneric({
      collection: 'website_analytics',
      req,
      searchableFields: ['key', 'value', 'type'],
      statusField: 'is_enabled',
    });
    res.json(out);
  } catch (err) {
    next(err);
  }
}
async function createAnalytics(req, res, next) {
  try {
    const { key, value, type, is_enabled } = req.body || {};
    const col = getCollection('website_analytics');
    const exists = await col.findOne({ key: String(key).trim() });
    if (exists) return res.status(409).json({ detail: 'Analytics key already exists' });
    const now = new Date();
    const doc = {
      key: String(key).trim(),
      value: value || null,
      type: type || 'text',
      is_enabled: is_enabled !== false,
      created_by: toId(req.user.id),
      created_by_email: req.user.email || null,
      created_at: now,
      updated_at: now,
    };
    const { insertedId } = await col.insertOne(doc);
    const inserted = await col.findOne({ _id: insertedId });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.analytics.create',
      entity_type: 'website_analytics',
      entity_id: insertedId.toString(),
      summary: `Created tracking key "${doc.key}"`,
      meta: { type: doc.type, is_enabled: doc.is_enabled },
    });
    res.status(201).json(toResponse(inserted));
  } catch (err) {
    next(err);
  }
}
async function updateAnalytics(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Tracking setting not found' });
    const col = getCollection('website_analytics');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Tracking setting not found' });
    const { key, value, type, is_enabled } = req.body || {};
    const update = { updated_at: new Date() };
    if (key !== undefined) {
      const k = String(key).trim();
      const other = await col.findOne({ key: k, _id: { $ne: id } });
      if (other) return res.status(409).json({ detail: 'Analytics key already exists' });
      update.key = k;
    }
    if (value !== undefined) update.value = value || null;
    if (type !== undefined) update.type = type;
    if (is_enabled !== undefined) update.is_enabled = is_enabled;
    await col.updateOne({ _id: id }, { $set: update });
    const doc = await col.findOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.analytics.update',
      entity_type: 'website_analytics',
      entity_id: id.toString(),
      summary: `Updated tracking key "${doc?.key || id.toString()}"`,
      meta: { changed: Object.keys(update).filter((k) => k !== 'updated_at') },
    });
    res.json(toResponse(doc));
  } catch (err) {
    next(err);
  }
}
async function deleteAnalytics(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ detail: 'Tracking setting not found' });
    const col = getCollection('website_analytics');
    const existing = await col.findOne({ _id: id });
    if (!existing) return res.status(404).json({ detail: 'Tracking setting not found' });
    await col.deleteOne({ _id: id });
    await logAuditEvent({
      req,
      actor: req.user,
      action: 'website.analytics.delete',
      entity_type: 'website_analytics',
      entity_id: id.toString(),
      summary: `Deleted tracking key "${existing.key || id.toString()}"`,
      meta: null,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  overview,
  listPages,
  createPage,
  updatePage,
  deletePage,
  listMenus,
  createMenu,
  updateMenu,
  deleteMenu,
  listContent,
  createContent,
  updateContent,
  deleteContent,
  listMedia,
  createMedia,
  updateMedia,
  deleteMedia,
  listSeo,
  createSeo,
  updateSeo,
  deleteSeo,
  listBlog,
  createBlog,
  updateBlog,
  deleteBlog,
  listPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
  listForms,
  createForm,
  updateForm,
  deleteForm,
  listBrand,
  createBrand,
  updateBrand,
  deleteBrand,
  listIntegrations,
  createIntegration,
  updateIntegration,
  deleteIntegration,
  listAnalytics,
  createAnalytics,
  updateAnalytics,
  deleteAnalytics,
};

