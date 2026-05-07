const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const addTrainerSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'Trainer name is required',
    }),
    email: Joi.string().email().trim().required().messages({
      'any.required': 'Trainer email is required',
    }),
    phone: Joi.string().max(50).trim().allow('', null).optional(),
    password: Joi.string().min(8).max(128).required().messages({
      'any.required': 'Password is required',
    }),
    send_credentials: Joi.boolean().optional().default(true),
    access_expires_at: Joi.date().iso().allow(null).optional(),
    // Only master_admin can set this; gym_admin will be forced to their own gym.
    gym_id: mongoIdSchema.allow('', null).optional(),
  }).required(),
});

const updateTrainerSchema = Joi.object({
  params: Joi.object({
    id: mongoIdSchema.required(),
  }).required(),
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().optional(),
    email: Joi.string().email().trim().optional(),
    is_active: Joi.boolean().optional(),
    access_expires_at: Joi.date().iso().allow(null).optional(),
  }).optional(),
});

const deleteTrainerSchema = Joi.object({
  params: Joi.object({
    id: mongoIdSchema.required(),
  }).required(),
});

module.exports = { addTrainerSchema, updateTrainerSchema, deleteTrainerSchema };

