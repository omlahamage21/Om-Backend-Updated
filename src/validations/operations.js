const Joi = require('joi');

const paginationQuery = Joi.object({
  q: Joi.string().max(200).allow('').optional(),
  status: Joi.string().max(40).allow('').optional(),
  type: Joi.string().max(40).allow('').optional(),
  limit: Joi.number().integer().min(1).max(200).default(50),
  offset: Joi.number().integer().min(0).default(0),
});

// Announcements
const listAnnouncementsSchema = { query: paginationQuery };
const createAnnouncementSchema = {
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().required(),
    body: Joi.string().min(1).max(8000).trim().required(),
    audience: Joi.array()
      .items(Joi.string().valid('master_admin', 'gym_admin', 'trainer', 'member', 'public'))
      .min(1)
      .default(['public']),
    status: Joi.string().valid('draft', 'published').default('draft'),
    publish_at: Joi.date().iso().allow(null).optional(),
    expires_at: Joi.date().iso().allow(null).optional(),
  }).required(),
};
const updateAnnouncementSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().optional(),
    body: Joi.string().min(1).max(8000).trim().optional(),
    audience: Joi.array()
      .items(Joi.string().valid('master_admin', 'gym_admin', 'trainer', 'member', 'public'))
      .min(1)
      .optional(),
    status: Joi.string().valid('draft', 'published').optional(),
    publish_at: Joi.date().iso().allow(null).optional(),
    expires_at: Joi.date().iso().allow(null).optional(),
  }).min(1),
};

// Email templates
const listEmailTemplatesSchema = { query: paginationQuery };
const createEmailTemplateSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(120).trim().required(),
    key: Joi.string().min(1).max(120).trim().required(),
    category: Joi.string().max(60).trim().allow('', null).optional(),
    subject: Joi.string().min(1).max(180).trim().required(),
    html: Joi.string().max(200000).allow('', null).optional(),
    text: Joi.string().max(200000).allow('', null).optional(),
    is_active: Joi.boolean().default(true),
  }).required(),
};
const updateEmailTemplateSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    name: Joi.string().min(1).max(120).trim().optional(),
    key: Joi.string().min(1).max(120).trim().optional(),
    category: Joi.string().max(60).trim().allow('', null).optional(),
    subject: Joi.string().min(1).max(180).trim().optional(),
    html: Joi.string().max(200000).allow('', null).optional(),
    text: Joi.string().max(200000).allow('', null).optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

// Messaging campaigns (SMS/WhatsApp)
const listMessageCampaignsSchema = { query: paginationQuery };
const createMessageCampaignSchema = {
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().required(),
    channel: Joi.string().valid('sms', 'whatsapp').required(),
    message: Joi.string().min(1).max(2000).trim().required(),
    to: Joi.array().items(Joi.string().min(6).max(32).trim()).min(1).max(500).required(),
    status: Joi.string().valid('draft', 'sent').default('draft'),
  }).required(),
};
const updateMessageCampaignSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    title: Joi.string().min(1).max(180).trim().optional(),
    message: Joi.string().min(1).max(2000).trim().optional(),
    to: Joi.array().items(Joi.string().min(6).max(32).trim()).min(1).max(500).optional(),
    status: Joi.string().valid('draft', 'sent').optional(),
  }).min(1),
};

module.exports = {
  listAnnouncementsSchema,
  createAnnouncementSchema,
  updateAnnouncementSchema,
  listEmailTemplatesSchema,
  createEmailTemplateSchema,
  updateEmailTemplateSchema,
  listMessageCampaignsSchema,
  createMessageCampaignSchema,
  updateMessageCampaignSchema,
};

