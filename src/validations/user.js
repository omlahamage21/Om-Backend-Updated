const Joi = require('joi');

const roleEnum = Joi.string().valid('master_admin', 'gym_admin', 'trainer', 'member');

const updateUserSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    role: roleEnum.optional(),
    gym_id: Joi.string().allow(null, '').optional(),
    is_active: Joi.boolean().optional(),
  }).min(1),
};

module.exports = { updateUserSchema };
