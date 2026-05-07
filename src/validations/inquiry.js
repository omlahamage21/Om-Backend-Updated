const Joi = require('joi');

const addInquirySchema = Joi.object({
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'Name is required',
    }),
    email: Joi.string().email().allow('', null).optional(),
    message: Joi.string().min(1).max(2000).trim().required().messages({
      'any.required': 'Message is required',
      'string.max': 'Message must be at most 2000 characters',
    }),
  }).required(),
});

const publicInquirySchema = Joi.object({
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required(),
    email: Joi.string().email().allow('', null).optional(),
    phone: Joi.string().max(32).trim().allow('', null).optional(),
    company: Joi.string().max(255).trim().allow('', null).optional(),
    category: Joi.string()
      .valid('general', 'sales', 'support', 'partnership', 'other')
      .default('general'),
    message: Joi.string().min(1).max(5000).trim().required(),
    page_url: Joi.string().uri().trim().allow('', null).optional(),
  }).required(),
});

module.exports = { addInquirySchema, publicInquirySchema };
