const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { getInvoiceSettings, updateInvoiceSettings } = require('../controllers/siteInvoiceSettingsController');

const router = express.Router();
const masterOnly = requireRoles('master_admin');
const readers = requireRoles('master_admin', 'gym_admin');

router.get('/invoice-settings', authenticate, readers, asyncHandler(getInvoiceSettings));
router.patch('/invoice-settings', authenticate, masterOnly, asyncHandler(updateInvoiceSettings));

module.exports = router;
