const express = require('express');
const router = express.Router();
const { validateBody } = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate } = require('../middleware/auth');
const {
  loginBodySchema,
  registerBodySchema,
  verifyEmailBodySchema,
  resendVerificationBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
  onboardingBodySchema,
} = require('../validations/auth');
const {
  checkEmail,
  register,
  login,
  getGoogleAuthUrl,
  googleCallback,
  completeOnboarding,
  resendVerification,
  verifyEmail,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const {
  sendRegistrationOtp,
  verifyRegistrationOtp,
  resendRegistrationOtp,
} = require('../controllers/registrationOtpController');

router.get('/check-email', asyncHandler(checkEmail));

// Pre-registration OTP flow
router.post('/send-registration-otp', asyncHandler(sendRegistrationOtp));
router.post('/verify-registration-otp', asyncHandler(verifyRegistrationOtp));
router.post('/resend-registration-otp', asyncHandler(resendRegistrationOtp));

router.post('/register', validateBody(registerBodySchema), asyncHandler(register));
router.post('/login', validateBody(loginBodySchema), asyncHandler(login));
router.get('/auth/google', asyncHandler(getGoogleAuthUrl));
router.get('/auth/google/callback', asyncHandler(googleCallback));
router.patch('/auth/onboarding', authenticate, validateBody(onboardingBodySchema), asyncHandler(completeOnboarding));
router.post('/resend-verification', validateBody(resendVerificationBodySchema), asyncHandler(resendVerification));
router.post('/verify-email', validateBody(verifyEmailBodySchema), asyncHandler(verifyEmail));
router.post('/forgot-password', validateBody(forgotPasswordBodySchema), asyncHandler(forgotPassword));
router.post('/reset-password', validateBody(resetPasswordBodySchema), asyncHandler(resetPassword));

module.exports = router;
