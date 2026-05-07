const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const { createMembershipSchema } = require('../validations/membership');
const { authenticate, requireRoles } = require('../middleware/auth');
const { subscriptionGate } = require('../middleware/subscriptionGate');
const { createMembership, listMemberships } = require('../controllers/membershipController');

const gymAdmin = requireRoles('master_admin', 'gym_admin');

router.post('/create', authenticate, gymAdmin, subscriptionGate, validate(createMembershipSchema), createMembership);
router.get('/list', authenticate, gymAdmin, subscriptionGate, listMemberships);

module.exports = router;
