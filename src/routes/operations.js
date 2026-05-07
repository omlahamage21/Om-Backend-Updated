const express = require('express');
const router = express.Router();

const validate = require('../middleware/validate');
const { authenticate, requireRoles } = require('../middleware/auth');
const opsVal = require('../validations/operations');
const ops = require('../controllers/operationsController');

// Master admin only
router.use(authenticate, requireRoles('master_admin'));

// Announcements
router.get('/announcements', validate(opsVal.listAnnouncementsSchema), ops.listAnnouncements);
router.post('/announcements', validate(opsVal.createAnnouncementSchema), ops.createAnnouncement);
router.put('/announcements/:id', validate(opsVal.updateAnnouncementSchema), ops.updateAnnouncement);
router.delete('/announcements/:id', ops.deleteAnnouncement);

// Email templates
router.get('/email-templates', validate(opsVal.listEmailTemplatesSchema), ops.listEmailTemplates);
router.post('/email-templates', validate(opsVal.createEmailTemplateSchema), ops.createEmailTemplate);
router.put('/email-templates/:id', validate(opsVal.updateEmailTemplateSchema), ops.updateEmailTemplate);
router.delete('/email-templates/:id', ops.deleteEmailTemplate);

// Messaging (SMS / WhatsApp) campaigns
router.get('/message-campaigns', validate(opsVal.listMessageCampaignsSchema), ops.listMessageCampaigns);
router.post('/message-campaigns', validate(opsVal.createMessageCampaignSchema), ops.createMessageCampaign);
router.put('/message-campaigns/:id', validate(opsVal.updateMessageCampaignSchema), ops.updateMessageCampaign);
router.delete('/message-campaigns/:id', ops.deleteMessageCampaign);

module.exports = router;

