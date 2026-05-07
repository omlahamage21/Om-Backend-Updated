const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { meetingRequestSchema } = require('../validations/sales');
const { meetingRequest } = require('../controllers/salesController');

router.post('/meeting-request', validate(meetingRequestSchema), asyncHandler(meetingRequest));

module.exports = router;

