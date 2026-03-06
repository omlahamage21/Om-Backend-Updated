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

module.exports = { addInquirySchema };
