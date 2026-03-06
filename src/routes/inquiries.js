const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const { addInquirySchema } = require('../validations/inquiry');
const { authenticate, requireRoles } = require('../middleware/auth');
const { addInquiry, listInquiries } = require('../controllers/inquiryController');

router.post('/add', authenticate, validate(addInquirySchema), addInquiry);
router.get('/list', authenticate, requireRoles('master_admin', 'gym_admin'), listInquiries);

module.exports = router;
