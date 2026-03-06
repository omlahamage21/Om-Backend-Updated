const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const generatePlanSchema = Joi.object({
  body: Joi.object({
    member_id: mongoIdSchema.required().messages({
      'any.required': 'member_id is required',
    }),
    goal: Joi.string().max(255).trim().optional().allow(''),
    preferences: Joi.string().max(1000).trim().optional().allow(''),
  }).required(),
});

const getMemberPlanSchema = Joi.object({
  params: Joi.object({
    member_id: mongoIdSchema.required(),
  }).required(),
});

module.exports = { generatePlanSchema, getMemberPlanSchema };
