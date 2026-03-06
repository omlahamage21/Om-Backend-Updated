const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const { getProfile } = require('../controllers/profileController');

router.get('/profile', authenticate, asyncHandler(getProfile));

module.exports = router;
