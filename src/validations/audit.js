const Joi = require('joi');

const listAuditSchema = {
  query: Joi.object({
    q: Joi.string().max(200).allow('').optional(),
    action: Joi.string().max(80).allow('').optional(),
    entity_type: Joi.string().max(80).allow('').optional(),
    actor_role: Joi.string().max(80).allow('').optional(),
    gym_id: Joi.string().allow('').optional(),
    from: Joi.date().iso().optional(),
    to: Joi.date().iso().optional(),
    limit: Joi.number().integer().min(1).max(200).default(50),
    offset: Joi.number().integer().min(0).default(0),
  }),
};

module.exports = { listAuditSchema };

