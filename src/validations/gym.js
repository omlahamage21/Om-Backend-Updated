const Joi = require('joi');

const planEnum = Joi.string().valid('basic', 'pro', 'enterprise').optional();
const statusEnum = Joi.string().valid('active', 'suspended').optional();

const createGymSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().required().messages({
      'any.required': 'Gym name is required',
    }),
    address: Joi.string().max(512).trim().allow('', null).optional(),
    plan: planEnum.default('basic'),
    status: statusEnum.default('active'),
    subscription_expiry: Joi.date().iso().allow(null).optional(),
  }),
};

const updateGymSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().optional(),
    address: Joi.string().max(512).trim().allow('', null).optional(),
    plan: planEnum,
    status: statusEnum,
    subscription_expiry: Joi.date().iso().allow(null).optional(),
    is_verified: Joi.boolean().optional(),
  }).min(1),
};

const updateMyGymSchema = {
  body: Joi.object({
    name: Joi.string().min(1).max(255).trim().optional(),
    address: Joi.string().max(512).trim().allow('', null).optional(),
    lat: Joi.number().min(-90).max(90).optional(),
    lng: Joi.number().min(-180).max(180).optional(),
  }).min(1),
};

const addMyGymPhotoSchema = {
  body: Joi.object({
    data_url: Joi.string().min(20).max(15_000_000).required(),
  }),
};

const updateMyGymLogoSchema = {
  body: Joi.object({
    data_url: Joi.string().min(20).max(15_000_000).required(),
  }),
};

const deleteMyGymPhotoSchema = {
  params: Joi.object({
    index: Joi.number().integer().min(0).max(20).required(),
  }),
};

module.exports = { createGymSchema, updateGymSchema, updateMyGymSchema, addMyGymPhotoSchema, updateMyGymLogoSchema, deleteMyGymPhotoSchema };
