const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { createGymSchema, updateGymSchema } = require('../validations/gym');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
	createGym,
	listGyms,
	listGymsPublic,
	getPublicOverview,
	updateGym,
	getDashboard,
	deleteGym,
} = require('../controllers/gymController');

const masterOnly = requireRoles('master_admin');

router.get('/list-public', asyncHandler(listGymsPublic));
router.get('/public-overview', asyncHandler(getPublicOverview));
router.post('/create', authenticate, masterOnly, validate(createGymSchema), asyncHandler(createGym));
router.get('/list', authenticate, masterOnly, asyncHandler(listGyms));
router.put('/:id', authenticate, masterOnly, validate(updateGymSchema), asyncHandler(updateGym));
router.delete('/:id', authenticate, masterOnly, asyncHandler(deleteGym));
router.get('/dashboard', authenticate, asyncHandler(getDashboard));

module.exports = router;
