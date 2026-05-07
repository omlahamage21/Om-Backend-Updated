const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const addMemberSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'Member name is required',
    }),
    email: Joi.string().email().allow('', null).optional(),
    phone: Joi.string().max(50).trim().allow('', null).optional(),
    password: Joi.string().min(8).max(128).allow('', null).optional(),
    send_credentials: Joi.boolean().optional().default(true),
    access_expires_at: Joi.date().iso().allow(null).optional(),
    status: Joi.string().valid('active', 'inactive', 'cancelled').optional(),
    trainer_id: mongoIdSchema.allow(null, '').optional(),
    // Only master_admin can set this; gym_admin/staff will be forced to their own gym.
    gym_id: mongoIdSchema.allow(null, '').optional(),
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

const assignTrainerSchema = Joi.object({
  params: Joi.object({
    id: mongoIdSchema.required(),
  }).required(),
  body: Joi.object({
    trainer_id: mongoIdSchema.allow(null, '').optional(),
  }).required(),
});

module.exports = { addMemberSchema, updateMemberSchema, deleteMemberSchema, assignTrainerSchema };
