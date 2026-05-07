const Joi = require('joi');

const timeSchema = Joi.string()
  .pattern(/^\d{2}:\d{2}$/)
  .message('Time must be HH:MM (24h)');

const daySchema = Joi.object({
  closed: Joi.boolean().default(false),
  open: timeSchema.allow('', null).optional(),
  close: timeSchema.allow('', null).optional(),
}).default({ closed: false, open: '06:00', close: '22:00' });

const weeklySchema = Joi.object({
  mon: daySchema,
  tue: daySchema,
  wed: daySchema,
  thu: daySchema,
  fri: daySchema,
  sat: daySchema,
  sun: daySchema,
}).required();

const closureSchema = Joi.object({
  date: Joi.date().iso().required(),
  label: Joi.string().max(120).trim().allow('', null).optional(),
}).required();

const updateGymScheduleSchema = {
  body: Joi.object({
    weekly: weeklySchema,
    closures: Joi.array().items(closureSchema).max(366).default([]),
  }).required(),
};

module.exports = { updateGymScheduleSchema };

