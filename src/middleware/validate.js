const Joi = require('joi');

/**
 * Validates req.body with a Joi schema (for body-only routes like login/register).
 */
function validateBody(bodySchema) {
  return (req, res, next) => {
    const input = req.body ?? {};
    const { error, value } = bodySchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) {
      const messages = error.details.map((d) => d.message).join('; ');
      return res.status(400).json({ detail: messages });
    }
    req.body = value;
    next();
  };
}

/**
 * Validates req.body, req.params, or req.query using Joi schemas.
 * Schema shape: { body?: Joi.Schema, params?: Joi.Schema, query?: Joi.Schema }
 */
function validate(schema) {
  return (req, res, next) => {
    const toValidate = {};
    const fullSchemaKeys = {};
    if (schema.body) {
      toValidate.body = req.body ?? {};
      fullSchemaKeys.body = schema.body;
    }
    if (schema.params) {
      toValidate.params = req.params ?? {};
      fullSchemaKeys.params = schema.params;
    }
    if (schema.query) {
      toValidate.query = req.query ?? {};
      fullSchemaKeys.query = schema.query;
    }
    if (Object.keys(fullSchemaKeys).length === 0) return next();
    const fullSchema = Joi.object(fullSchemaKeys);

    const { error, value } = fullSchema.validate(toValidate, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((d) => d.message).join('; ');
      return res.status(400).json({ detail: messages });
    }

    if (value.body !== undefined) req.body = value.body;
    if (value.params !== undefined) req.params = value.params;
    if (value.query !== undefined) req.query = value.query;
    next();
  };
}

module.exports = validate;
module.exports.validateBody = validateBody;
