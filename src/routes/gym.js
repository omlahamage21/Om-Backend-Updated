const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { createGymSchema } = require('../validations/gym');
const { authenticate, requireRoles } = require('../middleware/auth');
const { createGym, getDashboard } = require('../controllers/gymController');

router.post('/create', authenticate, requireRoles('master_admin'), validate(createGymSchema), asyncHandler(createGym));
router.get('/dashboard', authenticate, asyncHandler(getDashboard));

module.exports = router;
