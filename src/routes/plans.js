const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { createPlanSchema, updatePlanSchema, deletePlanSchema } = require('../validations/plan');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  listPublicPlans,
  listPlans,
  createPlan,
  updatePlan,
  deletePlan,
} = require('../controllers/planController');

const masterOnly = requireRoles('master_admin');

// Public pricing for marketing site
router.get('/public', asyncHandler(listPublicPlans));

// Master admin management
router.get('/', authenticate, masterOnly, asyncHandler(listPlans));
router.post('/', authenticate, masterOnly, validate(createPlanSchema), asyncHandler(createPlan));
router.put('/:id', authenticate, masterOnly, validate(updatePlanSchema), asyncHandler(updatePlan));
router.delete('/:id', authenticate, masterOnly, validate(deletePlanSchema), asyncHandler(deletePlan));

module.exports = router;

