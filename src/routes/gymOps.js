const express = require('express');
const router = express.Router();

const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const opsVal = require('../validations/gymOps');
const ops = require('../controllers/gymOpsController');

// Gym-admin scoped operations (announcements + reads)
router.use(authenticate);

// Gym announcements (gym_admin can manage for their gym)
router.get('/announcements', requireRoles('gym_admin'), validate(opsVal.listGymAnnouncementsSchema), asyncHandler(ops.listGymAnnouncements));
router.post('/announcements', requireRoles('gym_admin'), validate(opsVal.createGymAnnouncementSchema), asyncHandler(ops.createGymAnnouncement));
router.put('/announcements/:id', requireRoles('gym_admin'), validate(opsVal.updateGymAnnouncementSchema), asyncHandler(ops.updateGymAnnouncement));
router.delete('/announcements/:id', requireRoles('gym_admin'), validate(opsVal.deleteGymAnnouncementSchema), asyncHandler(ops.deleteGymAnnouncement));

// Trainer/member: read published announcements for their gym
router.get('/announcements/mine', requireRoles('trainer', 'member'), validate(opsVal.listMyAnnouncementsSchema), asyncHandler(ops.listMyAnnouncements));
router.post('/announcements/:id/seen', requireRoles('trainer', 'member'), validate(opsVal.markAnnouncementSeenSchema), asyncHandler(ops.markAnnouncementSeen));

module.exports = router;

