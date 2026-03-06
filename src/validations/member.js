const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const addMemberSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'Member name is required',
    }),
    email: Joi.string().email().allow('', null).optional(),
    phone: Joi.string().max(50).trim().allow('', null).optional(),
  }).required(),
});

const updateMemberSchema = Joi.object({
  params: Joi.object({
    id: mongoIdSchema.required(),
  }).required(),
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().optional(),
    email: Joi.string().email().allow('', null).optional(),
    phone: Joi.string().max(50).trim().allow('', null).optional(),
    status: Joi.string().valid('active', 'inactive', 'cancelled').optional(),
  }).optional(),
});

const deleteMemberSchema = Joi.object({
  params: Joi.object({
    id: mongoIdSchema.required(),
  }).required(),
});

module.exports = { addMemberSchema, updateMemberSchema, deleteMemberSchema };
