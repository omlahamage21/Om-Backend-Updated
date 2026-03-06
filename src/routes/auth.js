const express = require('express');
const router = express.Router();
const { validateBody } = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { loginBodySchema, registerBodySchema } = require('../validations/auth');
const { register, login } = require('../controllers/authController');

router.post('/register', validateBody(registerBodySchema), asyncHandler(register));
router.post('/login', validateBody(loginBodySchema), asyncHandler(login));

module.exports = router;
