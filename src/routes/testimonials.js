const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { createTestimonialSchema, updateTestimonialSchema } = require('../validations/testimonial');
const { listPublic, list, create, update, remove } = require('../controllers/testimonialController');

const masterOnly = requireRoles('master_admin');

router.get('/public', asyncHandler(listPublic));
router.get('/', authenticate, masterOnly, asyncHandler(list));
router.post('/', authenticate, masterOnly, validate(createTestimonialSchema), asyncHandler(create));
router.put('/:id', authenticate, masterOnly, validate(updateTestimonialSchema), asyncHandler(update));
router.delete('/:id', authenticate, masterOnly, asyncHandler(remove));

module.exports = router;
