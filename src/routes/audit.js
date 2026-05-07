const express = require('express');
const router = express.Router();

const validate = require('../middleware/validate');
const { authenticate, requireRoles } = require('../middleware/auth');
const { listAuditSchema } = require('../validations/audit');
const { listAuditEvents } = require('../controllers/auditController');

router.get('/list', authenticate, requireRoles('master_admin'), validate(listAuditSchema), listAuditEvents);

module.exports = router;

