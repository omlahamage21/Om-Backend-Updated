const Joi = require('joi');

const meetingRequestSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(120).trim().required(),
    email: Joi.string().email().max(255).required(),
    phone: Joi.string().max(32).allow('', null).optional(),
    gym_name: Joi.string().max(255).allow('', null).optional(),
    plan_interest: Joi.string().max(64).allow('', null).optional(),
    preferred_datetime: Joi.string().max(64).allow('', null).optional(),
    message: Joi.string().max(2000).allow('', null).optional(),
  }),
};

module.exports = { meetingRequestSchema };

