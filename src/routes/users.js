const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { createUserSchema, updateUserSchema, updateAccessExpiryByEmailSchema } = require('../validations/user');
const { validateBody } = require('../middleware/validate');
const { authenticate, requireRoles } = require('../middleware/auth');
const { sendAdminEmailOtpSchema, verifyAdminEmailOtpSchema } = require('../validations/adminEmailOtp');
const { listUsers, createUser, sendAdminEmailOtp, verifyAdminEmailOtp, updateUser, updateAccessExpiryByEmail, deleteUser } = require('../controllers/userController');

const masterOnly = requireRoles('master_admin');
const adminOnly = requireRoles('master_admin', 'gym_admin');

router.get('/list', authenticate, masterOnly, asyncHandler(listUsers));
router.post('/add', authenticate, masterOnly, validate(createUserSchema), asyncHandler(createUser));
router.put('/:id', authenticate, masterOnly, validate(updateUserSchema), asyncHandler(updateUser));
router.delete('/:id', authenticate, masterOnly, asyncHandler(deleteUser));

// Admin pre-verification for "Add user" / "Add trainer" flows (OTP before account exists)
router.post('/email-otp/send', authenticate, adminOnly, validateBody(sendAdminEmailOtpSchema.body), asyncHandler(sendAdminEmailOtp));
router.post('/email-otp/verify', authenticate, adminOnly, validateBody(verifyAdminEmailOtpSchema.body), asyncHandler(verifyAdminEmailOtp));

// Gym admin/master admin: set trainer/member access expiry by email (used by Members edit UI)
router.patch('/access-expiry', authenticate, adminOnly, validateBody(updateAccessExpiryByEmailSchema.body), asyncHandler(updateAccessExpiryByEmail));

module.exports = router;
