const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { createPlanSchema, updatePlanSchema, deletePlanSchema } = require('../validations/plan');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  getPlanById,
  listPublicPlans,
  listPlans,
  createPlan,
  updatePlan,
  deletePlan,
} = require('../controllers/planController');

const masterOnly = requireRoles('master_admin');
const masterOrGymAdmin = requireRoles('master_admin', 'gym_admin');

// Public pricing for marketing site
router.get('/public', asyncHandler(listPublicPlans));

// List plans: master admin (manage UI) + gym admin (subscription checkout uses same catalog)
router.get('/', authenticate, masterOrGymAdmin, asyncHandler(listPlans));
// Single plan (bookmark / deep link) — must stay below GET `/` and after `/public`
router.get('/:id', authenticate, masterOrGymAdmin, asyncHandler(getPlanById));
router.post('/', authenticate, masterOnly, validate(createPlanSchema), asyncHandler(createPlan));
router.put('/:id', authenticate, masterOnly, validate(updatePlanSchema), asyncHandler(updatePlan));
router.delete('/:id', authenticate, masterOnly, validate(deletePlanSchema), asyncHandler(deletePlan));

module.exports = router;

