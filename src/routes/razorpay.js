const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate } = require('../middleware/auth');
const { createOrderSchema, verifyPaymentSchema } = require('../validations/razorpay');
const { createOrder, verifyPayment, paymentStatus } = require('../controllers/razorpayController');

router.post('/create-order', authenticate, validate(createOrderSchema), asyncHandler(createOrder));
router.post('/verify', authenticate, validate(verifyPaymentSchema), asyncHandler(verifyPayment));
router.get('/payments', authenticate, asyncHandler(paymentStatus));

module.exports = router;
