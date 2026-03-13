const Joi = require('joi');

const createTestimonialSchema = Joi.object({
  name: Joi.string().min(1).max(255).trim().required().messages({
    'any.required': 'Name is required',
  }),
  role: Joi.string().max(255).trim().allow('', null).optional(),
  text: Joi.string().min(1).max(2000).trim().required().messages({
    'any.required': 'Quote text is required',
  }),
  rating: Joi.number().integer().min(1).max(5).optional(),
  image: Joi.string().max(2000).trim().allow('', null).optional(),
  sort_order: Joi.number().integer().optional(),
});

const updateTestimonialSchema = Joi.object({
  name: Joi.string().min(1).max(255).trim().optional(),
  role: Joi.string().max(255).trim().allow('', null).optional(),
  text: Joi.string().min(1).max(2000).trim().optional(),
  rating: Joi.number().integer().min(1).max(5).optional(),
  image: Joi.string().max(2000).trim().allow('', null).optional(),
  sort_order: Joi.number().integer().optional(),
}).min(1);

module.exports = { createTestimonialSchema, updateTestimonialSchema };
