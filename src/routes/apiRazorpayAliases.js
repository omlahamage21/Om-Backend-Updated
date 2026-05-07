/**
 * Standard tutorial-style paths (POST /api/create-order, POST /api/verify-payment)
 * alongside the existing /razorpay/* routes. Same handlers and auth.
 */
const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate } = require('../middleware/auth');
const { createOrderSchema, verifyPaymentSchema } = require('../validations/razorpay');
const { createOrder, verifyPayment } = require('../controllers/razorpayController');

router.post('/create-order', authenticate, validate(createOrderSchema), asyncHandler(createOrder));
router.post('/verify-payment', authenticate, validate(verifyPaymentSchema), asyncHandler(verifyPayment));

module.exports = router;
