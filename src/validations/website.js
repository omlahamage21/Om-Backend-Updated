const Joi = require('joi');

const listQuery = Joi.object({
  q: Joi.string().max(200).allow('').optional(),
  status: Joi.string().max(40).allow('').optional(),
  type: Joi.string().max(60).allow('').optional(),
  tag: Joi.string().max(60).allow('').optional(),
  indexable: Joi.boolean().optional(),
  limit: Joi.number().integer().min(1).max(200).default(50),
  offset: Joi.number().integer().min(0).default(0),
});

const listSchema = { query: listQuery };

const idParams = { params: Joi.object({ id: Joi.string().required() }) };

// Pages & Layouts
const createPageSchema = {
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().required(),
    slug: Joi.string().min(1).max(180).trim().required(),
    status: Joi.string().valid('draft', 'published').default('draft'),
    layout: Joi.string().max(80).allow('', null).optional(),
    sections_json: Joi.string().max(200000).allow('', null).optional(),
  }).required(),
};
const updatePageSchema = {
  ...idParams,
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().optional(),
    slug: Joi.string().min(1).max(180).trim().optional(),
    status: Joi.string().valid('draft', 'published').optional(),
    layout: Joi.string().max(80).allow('', null).optional(),
    sections_json: Joi.string().max(200000).allow('', null).optional(),
  }).min(1),
};

// Navigation & Menus
const createMenuSchema = {
  body: Joi.object({
    location: Joi.string().valid('header', 'footer', 'dashboard', 'other').default('header'),
    name: Joi.string().min(1).max(120).trim().required(),
    items_json: Joi.string().min(1).max(200000).required(),
    is_active: Joi.boolean().default(true),
  }).required(),
};
const updateMenuSchema = {
  ...idParams,
  body: Joi.object({
    location: Joi.string().valid('header', 'footer', 'dashboard', 'other').optional(),
    name: Joi.string().min(1).max(120).trim().optional(),
    items_json: Joi.string().min(1).max(200000).optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

// Content blocks
const createContentSchema = {
  body: Joi.object({
    key: Joi.string().min(1).max(140).trim().required(),
    label: Joi.string().max(180).trim().allow('', null).optional(),
    value: Joi.string().max(200000).allow('', null).optional(),
    type: Joi.string().valid('text', 'markdown', 'json').default('text'),
    is_active: Joi.boolean().default(true),
  }).required(),
};
const updateContentSchema = {
  ...idParams,
  body: Joi.object({
    key: Joi.string().min(1).max(140).trim().optional(),
    label: Joi.string().max(180).trim().allow('', null).optional(),
    value: Joi.string().max(200000).allow('', null).optional(),
    type: Joi.string().valid('text', 'markdown', 'json').optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

// Media library
const createMediaSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(180).trim().required(),
    url: Joi.string().uri().required(),
    kind: Joi.string().valid('image', 'video', 'file', 'other').default('image'),
    tags: Joi.array().items(Joi.string().max(40)).default([]),
  }).required(),
};
const updateMediaSchema = {
  ...idParams,
  body: Joi.object({
    name: Joi.string().min(1).max(180).trim().optional(),
    url: Joi.string().uri().optional(),
    kind: Joi.string().valid('image', 'video', 'file', 'other').optional(),
    tags: Joi.array().items(Joi.string().max(40)).optional(),
  }).min(1),
};

// SEO & Metadata
const createSeoSchema = {
  body: Joi.object({
    path: Joi.string().min(1).max(200).trim().required(),
    title: Joi.string().max(180).trim().allow('', null).optional(),
    description: Joi.string().max(400).trim().allow('', null).optional(),
    canonical_url: Joi.string().uri().allow('', null).optional(),
    og_title: Joi.string().max(180).trim().allow('', null).optional(),
    og_description: Joi.string().max(400).trim().allow('', null).optional(),
    og_type: Joi.string().max(60).trim().allow('', null).optional(),
    og_image_url: Joi.string().uri().allow('', null).optional(),
    twitter_card: Joi.string().valid('summary', 'summary_large_image', 'app', 'player', 'other').default('summary_large_image'),
    twitter_title: Joi.string().max(180).trim().allow('', null).optional(),
    twitter_description: Joi.string().max(400).trim().allow('', null).optional(),
    twitter_image_url: Joi.string().uri().allow('', null).optional(),
    robots_directives: Joi.array().items(Joi.string().max(40)).default([]),
    schema_json: Joi.string().max(200000).allow('', null).optional(),
    keywords: Joi.array().items(Joi.string().max(40)).default([]),
    indexable: Joi.boolean().default(true),
  }).required(),
};
const updateSeoSchema = {
  ...idParams,
  body: Joi.object({
    path: Joi.string().min(1).max(200).trim().optional(),
    title: Joi.string().max(180).trim().allow('', null).optional(),
    description: Joi.string().max(400).trim().allow('', null).optional(),
    canonical_url: Joi.string().uri().allow('', null).optional(),
    og_title: Joi.string().max(180).trim().allow('', null).optional(),
    og_description: Joi.string().max(400).trim().allow('', null).optional(),
    og_type: Joi.string().max(60).trim().allow('', null).optional(),
    og_image_url: Joi.string().uri().allow('', null).optional(),
    twitter_card: Joi.string().valid('summary', 'summary_large_image', 'app', 'player', 'other').optional(),
    twitter_title: Joi.string().max(180).trim().allow('', null).optional(),
    twitter_description: Joi.string().max(400).trim().allow('', null).optional(),
    twitter_image_url: Joi.string().uri().allow('', null).optional(),
    robots_directives: Joi.array().items(Joi.string().max(40)).optional(),
    schema_json: Joi.string().max(200000).allow('', null).optional(),
    keywords: Joi.array().items(Joi.string().max(40)).optional(),
    indexable: Joi.boolean().optional(),
  }).min(1),
};

// Blog & News
const createBlogSchema = {
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().required(),
    slug: Joi.string().min(1).max(180).trim().required(),
    excerpt: Joi.string().max(600).trim().allow('', null).optional(),
    content: Joi.string().min(1).max(200000).required(),
    status: Joi.string().valid('draft', 'published').default('draft'),
    tags: Joi.array().items(Joi.string().max(40)).default([]),
  }).required(),
};
const updateBlogSchema = {
  ...idParams,
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().optional(),
    slug: Joi.string().min(1).max(180).trim().optional(),
    excerpt: Joi.string().max(600).trim().allow('', null).optional(),
    content: Joi.string().min(1).max(200000).optional(),
    status: Joi.string().valid('draft', 'published').optional(),
    tags: Joi.array().items(Joi.string().max(40)).optional(),
  }).min(1),
};

// Promotions & Banners
const createPromotionSchema = {
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().required(),
    placement: Joi.string().valid('home', 'pricing', 'global', 'other').default('global'),
    message: Joi.string().min(1).max(2000).required(),
    cta_label: Joi.string().max(60).trim().allow('', null).optional(),
    cta_url: Joi.string().uri().allow('', null).optional(),
    start_at: Joi.date().iso().allow(null).optional(),
    end_at: Joi.date().iso().allow(null).optional(),
    is_active: Joi.boolean().default(true),
  }).required(),
};
const updatePromotionSchema = {
  ...idParams,
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().optional(),
    placement: Joi.string().valid('home', 'pricing', 'global', 'other').optional(),
    message: Joi.string().min(1).max(2000).optional(),
    cta_label: Joi.string().max(60).trim().allow('', null).optional(),
    cta_url: Joi.string().uri().allow('', null).optional(),
    start_at: Joi.date().iso().allow(null).optional(),
    end_at: Joi.date().iso().allow(null).optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

// Forms & Lead Capture (form definitions)
const createFormSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(180).trim().required(),
    key: Joi.string().min(1).max(120).trim().required(),
    fields_json: Joi.string().min(1).max(200000).required(),
    is_active: Joi.boolean().default(true),
  }).required(),
};
const updateFormSchema = {
  ...idParams,
  body: Joi.object({
    name: Joi.string().min(1).max(180).trim().optional(),
    key: Joi.string().min(1).max(120).trim().optional(),
    fields_json: Joi.string().min(1).max(200000).optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

// Brand Assets
const createBrandAssetSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(180).trim().required(),
    kind: Joi.string().valid('logo', 'icon', 'color', 'font', 'doc', 'other').default('other'),
    url: Joi.string().uri().allow('', null).optional(),
    notes: Joi.string().max(2000).allow('', null).optional(),
  }).required(),
};
const updateBrandAssetSchema = {
  ...idParams,
  body: Joi.object({
    name: Joi.string().min(1).max(180).trim().optional(),
    kind: Joi.string().valid('logo', 'icon', 'color', 'font', 'doc', 'other').optional(),
    url: Joi.string().uri().allow('', null).optional(),
    notes: Joi.string().max(2000).allow('', null).optional(),
  }).min(1),
};

// Integrations
const createIntegrationSchema = {
  body: Joi.object({
    provider: Joi.string().min(1).max(80).trim().required(),
    name: Joi.string().min(1).max(180).trim().required(),
    config_json: Joi.string().max(200000).allow('', null).optional(),
    is_enabled: Joi.boolean().default(true),
  }).required(),
};
const updateIntegrationSchema = {
  ...idParams,
  body: Joi.object({
    provider: Joi.string().min(1).max(80).trim().optional(),
    name: Joi.string().min(1).max(180).trim().optional(),
    config_json: Joi.string().max(200000).allow('', null).optional(),
    is_enabled: Joi.boolean().optional(),
  }).min(1),
};

// Tracking & Analytics settings
const createAnalyticsSchema = {
  body: Joi.object({
    key: Joi.string().min(1).max(120).trim().required(),
    value: Joi.string().max(200000).allow('', null).optional(),
    type: Joi.string().valid('text', 'json').default('text'),
    is_enabled: Joi.boolean().default(true),
  }).required(),
};
const updateAnalyticsSchema = {
  ...idParams,
  body: Joi.object({
    key: Joi.string().min(1).max(120).trim().optional(),
    value: Joi.string().max(200000).allow('', null).optional(),
    type: Joi.string().valid('text', 'json').optional(),
    is_enabled: Joi.boolean().optional(),
  }).min(1),
};

module.exports = {
  listSchema,
  createPageSchema,
  updatePageSchema,
  createMenuSchema,
  updateMenuSchema,
  createContentSchema,
  updateContentSchema,
  createMediaSchema,
  updateMediaSchema,
  createSeoSchema,
  updateSeoSchema,
  createBlogSchema,
  updateBlogSchema,
  createPromotionSchema,
  updatePromotionSchema,
  createFormSchema,
  updateFormSchema,
  createBrandAssetSchema,
  updateBrandAssetSchema,
  createIntegrationSchema,
  updateIntegrationSchema,
  createAnalyticsSchema,
  updateAnalyticsSchema,
};

