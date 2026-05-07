const express = require('express');
const router = express.Router();
const asyncHandler = require('../middleware/asyncHandler');
const { validateBody } = require('../middleware/validate');
const validate = require('../middleware/validate');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  listApprovalsQuerySchema,
  approveBodySchema,
  rejectBodySchema,
} = require('../validations/approvals');
const { listApprovals, approveUser, rejectUser } = require('../controllers/approvalsController');

const gymAdminOrMaster = requireRoles('master_admin', 'gym_admin');

router.get('/list', authenticate, gymAdminOrMaster, validate({ query: listApprovalsQuerySchema }), asyncHandler(listApprovals));
router.put('/:id/approve', authenticate, gymAdminOrMaster, validateBody(approveBodySchema), asyncHandler(approveUser));
router.put('/:id/reject', authenticate, gymAdminOrMaster, validateBody(rejectBodySchema), asyncHandler(rejectUser));

module.exports = router;

