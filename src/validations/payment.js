const Joi = require('joi');

const mongoIdSchema = Joi.string().pattern(/^[a-fA-F0-9]{24}$/).message('Invalid ID format');

const addPaymentSchema = Joi.object({
  body: Joi.object({
    member_id: mongoIdSchema.required().messages({
      'any.required': 'member_id is required',
    }),
    amount: Joi.number().positive().required().messages({
      'any.required': 'amount is required',
      'number.positive': 'amount must be greater than 0',
    }),
    currency: Joi.string().length(3).uppercase().optional().default('USD'),
    method: Joi.string().max(50).trim().allow('', null).optional(),
  }).required(),
});

module.exports = { addPaymentSchema };
