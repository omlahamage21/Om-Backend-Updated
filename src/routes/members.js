const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { addMemberSchema, updateMemberSchema, deleteMemberSchema } = require('../validations/member');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  addMember,
  listMembers,
  updateMember,
  deleteMember,
} = require('../controllers/memberController');

const gymStaff = requireRoles('master_admin', 'gym_admin', 'trainer');

router.post('/add', authenticate, gymStaff, validate(addMemberSchema), asyncHandler(addMember));
router.get('/list', authenticate, gymStaff, asyncHandler(listMembers));
router.put('/update/:id', authenticate, gymStaff, validate(updateMemberSchema), asyncHandler(updateMember));
router.delete('/delete/:id', authenticate, gymStaff, validate(deleteMemberSchema), asyncHandler(deleteMember));

module.exports = router;
