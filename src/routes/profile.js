const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { getProfile, updateProfile, changePassword } = require('../controllers/profileController');

router.get('/profile', authenticate, asyncHandler(getProfile));
router.patch('/profile', authenticate, asyncHandler(updateProfile));
router.post('/profile/change-password', authenticate, asyncHandler(changePassword));

module.exports = router;
