const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const { addPaymentSchema } = require('../validations/payment');
const { authenticate, requireRoles } = require('../middleware/auth');
const { addPayment, paymentHistory } = require('../controllers/paymentController');

const gymAdmin = requireRoles('master_admin', 'gym_admin');

router.post('/add', authenticate, gymAdmin, validate(addPaymentSchema), addPayment);
router.get('/history', authenticate, gymAdmin, paymentHistory);

module.exports = router;
