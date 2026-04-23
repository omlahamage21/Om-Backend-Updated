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
	listPendingGyms,
	verifyGym,
	rejectGym,
} = require('../controllers/gymController');

const masterOnly = requireRoles('master_admin');

router.get('/list-public', asyncHandler(listGymsPublic));
router.get('/public-overview', asyncHandler(getPublicOverview));
router.post('/create', authenticate, masterOnly, validate(createGymSchema), asyncHandler(createGym));
router.get('/list', authenticate, masterOnly, asyncHandler(listGyms));
router.get('/pending', authenticate, masterOnly, asyncHandler(listPendingGyms));
router.put('/:id/verify', authenticate, masterOnly, asyncHandler(verifyGym));
router.put('/:id/reject', authenticate, masterOnly, asyncHandler(rejectGym));
router.put('/:id', authenticate, masterOnly, validate(updateGymSchema), asyncHandler(updateGym));
router.delete('/:id', authenticate, masterOnly, asyncHandler(deleteGym));
router.get('/dashboard', authenticate, asyncHandler(getDashboard));

module.exports = router;
