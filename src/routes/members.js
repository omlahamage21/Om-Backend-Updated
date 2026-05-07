const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { addMemberSchema, updateMemberSchema, deleteMemberSchema, assignTrainerSchema } = require('../validations/member');
const { authenticate, requireRoles } = require('../middleware/auth');
const { subscriptionGate } = require('../middleware/subscriptionGate');
const {
  addMember,
  listMembers,
  updateMember,
  deleteMember,
  assignTrainer,
} = require('../controllers/memberController');

const gymStaff = requireRoles('master_admin', 'gym_admin', 'trainer');
const gymAdminOnly = requireRoles('master_admin', 'gym_admin');

router.post('/add', authenticate, gymStaff, subscriptionGate, validate(addMemberSchema), asyncHandler(addMember));
router.get('/list', authenticate, gymStaff, subscriptionGate, asyncHandler(listMembers));
router.put('/update/:id', authenticate, gymStaff, subscriptionGate, validate(updateMemberSchema), asyncHandler(updateMember));
router.put('/assign-trainer/:id', authenticate, gymAdminOnly, subscriptionGate, validate(assignTrainerSchema), asyncHandler(assignTrainer));
router.delete('/delete/:id', authenticate, gymStaff, subscriptionGate, validate(deleteMemberSchema), asyncHandler(deleteMember));

module.exports = router;
