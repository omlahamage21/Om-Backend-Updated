const Joi = require('joi');

const sendAdminEmailOtpSchema = {
  body: Joi.object({
    email: Joi.string().email().trim().required(),
  }).required(),
};

const verifyAdminEmailOtpSchema = {
  body: Joi.object({
    email: Joi.string().email().trim().required(),
    code: Joi.string().pattern(/^[0-9]{6}$/).required().messages({
      'string.pattern.base': 'Verification code must be 6 digits',
    }),
  }).required(),
};

module.exports = { sendAdminEmailOtpSchema, verifyAdminEmailOtpSchema };

