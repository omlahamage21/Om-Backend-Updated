const Joi = require('joi');

const createGymSchema = Joi.object({
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'Gym name is required',
    }),
    address: Joi.string().max(512).trim().allow('', null).optional(),
  }).required(),
});

module.exports = { createGymSchema };
