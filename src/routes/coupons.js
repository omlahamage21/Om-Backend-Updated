const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  createCouponSchema,
  updateCouponSchema,
  deleteCouponSchema,
  validateCouponBodySchema,
} = require('../validations/coupon');
const {
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateCouponForCheckout,
} = require('../controllers/couponController');

const masterOnly = requireRoles('master_admin');
const validateCouponRoles = requireRoles('gym_admin', 'master_admin');

router.get('/', authenticate, masterOnly, asyncHandler(listCoupons));
router.post('/', authenticate, masterOnly, validate(createCouponSchema), asyncHandler(createCoupon));
router.put('/:id', authenticate, masterOnly, validate(updateCouponSchema), asyncHandler(updateCoupon));
router.delete('/:id', authenticate, masterOnly, validate(deleteCouponSchema), asyncHandler(deleteCoupon));
router.post('/validate', authenticate, validateCouponRoles, validate(validateCouponBodySchema), asyncHandler(validateCouponForCheckout));

module.exports = router;
