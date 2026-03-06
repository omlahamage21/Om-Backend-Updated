const Joi = require('joi');

const roleEnum = Joi.string().valid('master_admin', 'gym_admin', 'trainer', 'member');

const loginBodySchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required',
  }),
  password: Joi.string().min(6).max(128).required().messages({
    'string.min': 'Password must be at least 6 characters',
    'any.required': 'Password is required',
  }),
});

const registerBodySchema = Joi.object({
  name: Joi.string().min(1).max(255).trim().required().messages({
    'any.required': 'Name is required',
  }),
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required',
  }),
  password: Joi.string().min(6).max(128).required().messages({
    'string.min': 'Password must be at least 6 characters',
    'any.required': 'Password is required',
  }),
  role: roleEnum.optional().default('member'),
  gym_name: Joi.string().max(255).trim().allow('', null).optional(),
});

module.exports = { loginBodySchema, registerBodySchema };
