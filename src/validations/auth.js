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
  password: Joi.string().min(8).max(128).required().messages({
    'string.min': 'Password must be at least 8 characters',
    'any.required': 'Password is required',
  }),
  role: roleEnum.optional().default('member'),
  gym_name: Joi.string().max(255).trim().allow('', null).optional(),
  gym_location: Joi.string().max(500).trim().allow('', null).optional(),
  gym_id: Joi.string().allow('', null).optional(),
});

const verifyEmailBodySchema = Joi.object({
  email: Joi.string().email().required(),
  code: Joi.string().pattern(/^[0-9]{6}$/).required().messages({
    'string.pattern.base': 'Verification code must be 6 digits',
  }),
});

const resendVerificationBodySchema = Joi.object({
  email: Joi.string().email().required().messages({
    'any.required': 'Email is required',
  }),
});

const forgotPasswordBodySchema = Joi.object({
  email: Joi.string().email().required(),
});

const resetPasswordBodySchema = Joi.object({
  email: Joi.string().email().required(),
  code: Joi.string().pattern(/^[0-9]{6}$/).required().messages({
    'string.pattern.base': 'Reset code must be 6 digits',
  }),
  new_password: Joi.string().min(6).max(128).required(),
});

const onboardingBodySchema = Joi.object({
  role: roleEnum.required().messages({
    'any.required': 'Role is required',
  }),
  gym_name: Joi.string().max(255).trim().allow('', null).optional(),
  gym_location: Joi.string().max(500).trim().allow('', null).optional(),
  gym_id: Joi.string().allow('', null).optional(),
  phone: Joi.string().max(40).trim().allow('', null).optional(),
});

module.exports = {
  loginBodySchema,
  registerBodySchema,
  verifyEmailBodySchema,
  resendVerificationBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
  onboardingBodySchema,
};
