const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { subscriptionGate } = require('../middleware/subscriptionGate');
const { addTrainerSchema, updateTrainerSchema, deleteTrainerSchema } = require('../validations/trainer');
const { listTrainers, addTrainer, updateTrainer, deleteTrainer } = require('../controllers/trainerController');

const gymAdminOrMaster = requireRoles('master_admin', 'gym_admin');

router.get('/list', authenticate, gymAdminOrMaster, subscriptionGate, asyncHandler(listTrainers));
router.post('/add', authenticate, gymAdminOrMaster, subscriptionGate, validate(addTrainerSchema), asyncHandler(addTrainer));
router.put('/update/:id', authenticate, gymAdminOrMaster, subscriptionGate, validate(updateTrainerSchema), asyncHandler(updateTrainer));
router.delete('/delete/:id', authenticate, gymAdminOrMaster, subscriptionGate, validate(deleteTrainerSchema), asyncHandler(deleteTrainer));

module.exports = router;

