const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { createGymSchema, updateGymSchema, updateMyGymSchema, addMyGymPhotoSchema, updateMyGymLogoSchema, deleteMyGymPhotoSchema } = require('../validations/gym');
const { updateGymScheduleSchema } = require('../validations/gymSchedule');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
	createGym,
	listGyms,
	listGymsPublic,
	getPublicOverview,
	updateGym,
	getDashboard,
  getMyGym,
  updateMyGym,
  getGymSchedule,
  updateGymSchedule,
  addMyGymPhoto,
  updateMyGymLogo,
  deleteMyGymPhoto,
	deleteGym,
	listPendingGyms,
	listRejectedGyms,
	verifyGym,
	rejectGym,
  getGymById,
  listGymRazorpayOrders,
} = require('../controllers/gymController');

const masterOnly = requireRoles('master_admin');

router.get('/list-public', asyncHandler(listGymsPublic));
router.get('/public-overview', asyncHandler(getPublicOverview));
router.post('/create', authenticate, masterOnly, validate(createGymSchema), asyncHandler(createGym));
router.get('/list', authenticate, masterOnly, asyncHandler(listGyms));
router.get('/pending', authenticate, masterOnly, asyncHandler(listPendingGyms));
router.get('/rejected', authenticate, masterOnly, asyncHandler(listRejectedGyms));
router.put('/:id/verify', authenticate, masterOnly, asyncHandler(verifyGym));
router.put('/:id/reject', authenticate, masterOnly, asyncHandler(rejectGym));
router.put('/:id', authenticate, masterOnly, validate(updateGymSchema), asyncHandler(updateGym));
router.delete('/:id', authenticate, masterOnly, asyncHandler(deleteGym));
router.get('/dashboard', authenticate, asyncHandler(getDashboard));
router.get('/me', authenticate, asyncHandler(getMyGym));
router.get('/schedule', authenticate, requireRoles('gym_admin', 'trainer', 'member'), asyncHandler(getGymSchedule));
router.patch('/schedule', authenticate, requireRoles('gym_admin'), validate(updateGymScheduleSchema), asyncHandler(updateGymSchedule));
router.patch('/me', authenticate, requireRoles('gym_admin', 'master_admin'), validate(updateMyGymSchema), asyncHandler(updateMyGym));
router.post('/me/logo', authenticate, requireRoles('gym_admin'), validate(updateMyGymLogoSchema), asyncHandler(updateMyGymLogo));
router.post('/me/photos', authenticate, requireRoles('gym_admin'), validate(addMyGymPhotoSchema), asyncHandler(addMyGymPhoto));
router.delete('/me/photos/:index', authenticate, requireRoles('gym_admin'), validate(deleteMyGymPhotoSchema), asyncHandler(deleteMyGymPhoto));

// Master: single gym + subscription payment orders (must be after static paths like /me, /dashboard)
router.get('/:id/razorpay-orders', authenticate, masterOnly, asyncHandler(listGymRazorpayOrders));
router.get('/:id', authenticate, masterOnly, asyncHandler(getGymById));

module.exports = router;
