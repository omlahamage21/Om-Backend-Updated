const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const { generatePlanSchema, getMemberPlanSchema } = require('../validations/ai');
const { authenticate, requireRoles } = require('../middleware/auth');
const { subscriptionGate } = require('../middleware/subscriptionGate');
const { generatePlan, getMemberPlan } = require('../controllers/aiController');

const allowed = requireRoles('master_admin', 'gym_admin', 'trainer', 'member');

router.post('/generate-plan', authenticate, allowed, subscriptionGate, validate(generatePlanSchema), generatePlan);
router.get('/member-plan/:member_id', authenticate, allowed, subscriptionGate, validate(getMemberPlanSchema), getMemberPlan);

module.exports = router;
