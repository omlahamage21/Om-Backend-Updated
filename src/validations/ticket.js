const Joi = require('joi');

const createTicketBodySchema = Joi.object({
  subject: Joi.string().min(1).max(255).trim().required(),
  category: Joi.string().valid('general', 'technical', 'billing', 'feature', 'sales', 'account', 'partnership', 'other').default('general'),
  message: Joi.string().min(1).max(8000).trim().required(),
  email: Joi.string().email().required(),
  name: Joi.string().min(1).max(255).trim().optional(),
  phone: Joi.string().max(32).trim().allow('', null).optional(),
  company: Joi.string().max(255).trim().allow('', null).optional(),
  gym_name: Joi.string().max(255).trim().allow('', null).optional(),
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
  preferred_contact: Joi.string().valid('email', 'phone', 'whatsapp').default('email'),
  page_url: Joi.string().uri().trim().allow('', null).optional(),
  reason: Joi.string().max(200).trim().allow('', null).optional(),
});

const contactFormBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).trim().required(),
  email: Joi.string().email().required(),
  phone: Joi.string().max(32).trim().allow('', null).optional(),
  company: Joi.string().max(255).trim().allow('', null).optional(),
  subject: Joi.string().min(1).max(255).trim().required(),
  category: Joi.string().valid('general', 'sales', 'support', 'partnership', 'other').default('general'),
  message: Joi.string().min(1).max(5000).trim().required(),
});

const updateTicketSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    status: Joi.string().valid('open', 'in_progress', 'verified', 'solved').optional(),
    admin_notes: Joi.string().max(2000).allow('', null).optional(),
  }).min(1),
};

module.exports = { createTicketBodySchema, contactFormBodySchema, updateTicketSchema };
