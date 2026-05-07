const Joi = require('joi');

const mongoId = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const createCouponSchema = {
  body: Joi.object({
    code: Joi.string().min(2).max(32).required(),
    description: Joi.string().max(500).allow('', null).optional(),
    discount_type: Joi.string().valid('percent', 'fixed_paise').required(),
    discount_value: Joi.number().positive().required(),
    max_discount_paise: Joi.number().integer().min(100).allow(null).optional(),
    max_redemptions: Joi.number().integer().min(1).allow(null).optional(),
    valid_from: Joi.date().iso().allow(null).optional(),
    valid_until: Joi.date().iso().allow(null).optional(),
    applies_to: Joi.string().valid('subscription', 'all').default('subscription'),
    plan_ids: Joi.array().items(mongoId).default([]),
    is_active: Joi.boolean().default(true),
  }),
};

const updateCouponSchema = {
  params: Joi.object({ id: mongoId.required() }),
  body: Joi.object({
    code: Joi.string().min(2).max(32).optional(),
    description: Joi.string().max(500).allow('', null).optional(),
    discount_type: Joi.string().valid('percent', 'fixed_paise').optional(),
    discount_value: Joi.number().positive().optional(),
    max_discount_paise: Joi.number().integer().min(100).allow(null).optional(),
    max_redemptions: Joi.number().integer().min(1).allow(null).optional(),
    valid_from: Joi.date().iso().allow(null).optional(),
    valid_until: Joi.date().iso().allow(null).optional(),
    applies_to: Joi.string().valid('subscription', 'all').optional(),
    plan_ids: Joi.array().items(mongoId).optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

const deleteCouponSchema = {
  params: Joi.object({ id: mongoId.required() }),
};

const validateCouponBodySchema = {
  body: Joi.object({
    code: Joi.string().min(1).max(40).required(),
    plan_id: Joi.string().allow('', null).optional(),
    billing_mode: Joi.string().valid('monthly', 'yearly').default('monthly'),
    duration_months: Joi.number().integer().valid(1, 3, 6, 12).default(1),
  }),
};

module.exports = {
  createCouponSchema,
  updateCouponSchema,
  deleteCouponSchema,
  validateCouponBodySchema,
};
