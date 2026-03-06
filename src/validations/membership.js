const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const createMembershipSchema = Joi.object({
  body: Joi.object({
    member_id: mongoIdSchema.required().messages({
      'any.required': 'member_id is required',
    }),
    plan_name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'plan_name is required',
    }),
    price: Joi.number().min(0).required().messages({
      'any.required': 'price is required',
      'number.min': 'price must be 0 or greater',
    }),
    billing_period: Joi.string().max(50).trim().optional().default('monthly'),
  }).required(),
});

module.exports = { createMembershipSchema };
