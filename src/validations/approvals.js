const Joi = require('joi');

const listApprovalsQuerySchema = Joi.object({
  role: Joi.string().valid('trainer', 'member').allow('', null).optional(),
  status: Joi.string().valid('pending', 'approved', 'rejected').allow('', null).optional(),
  q: Joi.string().max(200).allow('', null).optional(),
  limit: Joi.number().integer().min(1).max(200).default(50),
  offset: Joi.number().integer().min(0).default(0),
});

const approveBodySchema = Joi.object({
  note: Joi.string().max(500).allow('', null).optional(),
  expires_at: Joi.date().iso().allow(null).optional(),
});

const rejectBodySchema = Joi.object({
  reason: Joi.string().min(2).max(500).required(),
});

module.exports = {
  listApprovalsQuerySchema,
  approveBodySchema,
  rejectBodySchema,
};

