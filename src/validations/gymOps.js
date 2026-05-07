const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const paginationQuery = Joi.object({
  q: Joi.string().max(200).allow('').optional(),
  status: Joi.string().valid('draft', 'published').allow('').optional(),
  limit: Joi.number().integer().min(1).max(200).default(50),
  offset: Joi.number().integer().min(0).default(0),
});

const listGymAnnouncementsSchema = { query: paginationQuery };

const createGymAnnouncementSchema = {
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().required(),
    body: Joi.string().min(1).max(8000).trim().required(),
    audience: Joi.array()
      .items(Joi.string().valid('trainer', 'member', 'all'))
      .min(1)
      .default(['all']),
    status: Joi.string().valid('draft', 'published').default('draft'),
    publish_at: Joi.date().iso().allow(null).optional(),
    expires_at: Joi.date().iso().allow(null).optional(),
    pinned: Joi.boolean().default(false),
  }).required(),
};

const updateGymAnnouncementSchema = {
  params: Joi.object({ id: mongoIdSchema.required() }),
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().optional(),
    body: Joi.string().min(1).max(8000).trim().optional(),
    audience: Joi.array().items(Joi.string().valid('trainer', 'member', 'all')).min(1).optional(),
    status: Joi.string().valid('draft', 'published').optional(),
    publish_at: Joi.date().iso().allow(null).optional(),
    expires_at: Joi.date().iso().allow(null).optional(),
    pinned: Joi.boolean().optional(),
  }).min(1),
};

const deleteGymAnnouncementSchema = { params: Joi.object({ id: mongoIdSchema.required() }) };

const listMyAnnouncementsSchema = { query: Joi.object({ limit: Joi.number().integer().min(1).max(100).default(20) }) };

const markAnnouncementSeenSchema = { params: Joi.object({ id: mongoIdSchema.required() }) };

module.exports = {
  listGymAnnouncementsSchema,
  createGymAnnouncementSchema,
  updateGymAnnouncementSchema,
  deleteGymAnnouncementSchema,
  listMyAnnouncementsSchema,
  markAnnouncementSeenSchema,
};

