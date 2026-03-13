const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { updateUserSchema } = require('../validations/user');
const { authenticate, requireRoles } = require('../middleware/auth');
const { listUsers, updateUser, deleteUser } = require('../controllers/userController');

const masterOnly = requireRoles('master_admin');

router.get('/list', authenticate, masterOnly, asyncHandler(listUsers));
router.put('/:id', authenticate, masterOnly, validate(updateUserSchema), asyncHandler(updateUser));
router.delete('/:id', authenticate, masterOnly, asyncHandler(deleteUser));

module.exports = router;
