const Joi = require('joi');

const mongoId = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const basePlanBody = {
  name: Joi.string().min(1).max(255).trim().required(),
  price_display: Joi.string().min(1).max(64).required(),
  period_label: Joi.string().max(32).default('/month'),
  annual_display: Joi.string().max(128).allow('', null).optional(),
  annual_display_alt: Joi.string().max(128).allow('', null).optional(),
  description: Joi.string().max(512).required(),
  features: Joi.array().items(Joi.string().min(1).max(256)).min(1).required(),
  cta_label: Joi.string().max(64).allow('', null).optional(),
  is_featured: Joi.boolean().default(false),
  sort_order: Joi.number().integer().min(0).default(0),
  amount_paise: Joi.number().integer().min(100).allow(null).optional(),
  /** One-time yearly total in paise (e.g. 10% off vs 12× monthly) */
  yearly_amount_paise: Joi.number().integer().min(100).allow(null).optional(),
  duration_days: Joi.number().integer().min(1).max(3650).default(30),
  max_members: Joi.number().integer().min(1).allow(null).optional(),
  max_trainers: Joi.number().integer().min(1).allow(null).optional(),
};

const createPlanSchema = {
  body: Joi.object(basePlanBody),
};

const updatePlanSchema = {
  params: Joi.object({
    id: mongoId.required(),
  }),
  body: Joi.object({
    ...basePlanBody,
  }).min(1),
};

const deletePlanSchema = {
  params: Joi.object({
    id: mongoId.required(),
  }),
};

module.exports = { createPlanSchema, updatePlanSchema, deletePlanSchema };

