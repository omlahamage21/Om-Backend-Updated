const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const { addInquirySchema, publicInquirySchema } = require('../validations/inquiry');
const { authenticate, requireRoles } = require('../middleware/auth');
const { subscriptionGate } = require('../middleware/subscriptionGate');
const { addInquiry, submitPublicInquiry, listInquiries } = require('../controllers/inquiryController');

router.post('/add', authenticate, subscriptionGate, validate(addInquirySchema), addInquiry);
router.post('/public', validate(publicInquirySchema), submitPublicInquiry);
router.get('/list', authenticate, requireRoles('master_admin', 'gym_admin'), subscriptionGate, listInquiries);

module.exports = router;
