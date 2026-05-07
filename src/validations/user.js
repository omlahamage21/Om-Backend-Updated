const Joi = require('joi');

const roleEnum = Joi.string().valid('master_admin', 'gym_admin', 'trainer', 'member');

const createUserSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required(),
    email: Joi.string().email().trim().required(),
    password: Joi.string().min(8).max(128).required(),
    role: roleEnum.required(),
    gym_name: Joi.string().max(255).trim().allow('', null).optional(),
    gym_location: Joi.string().max(500).trim().allow('', null).optional(),
    gym_id: Joi.string().allow('', null).optional(),
  }).required(),
};

const updateUserSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    role: roleEnum.optional(),
    gym_id: Joi.string().allow(null, '').optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

const updateAccessExpiryByEmailSchema = {
  body: Joi.object({
    email: Joi.string().email().trim().required(),
    expires_at: Joi.date().iso().allow(null).required(),
  }).required(),
};

module.exports = { createUserSchema, updateUserSchema, updateAccessExpiryByEmailSchema };
