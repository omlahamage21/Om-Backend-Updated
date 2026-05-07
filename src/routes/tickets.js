const express = require('express');
const router = express.Router();
const validate = require('../middleware/validate');
const { validateBody } = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const { authenticate, requireRoles, optionalAuthenticate } = require('../middleware/auth');
const {
  createTicketBodySchema,
  contactFormBodySchema,
  updateTicketSchema,
} = require('../validations/ticket');
const {
  createTicket,
  submitContact,
  listTickets,
  getTicket,
  updateTicket,
} = require('../controllers/ticketController');

router.post('/contact', validateBody(contactFormBodySchema), asyncHandler(submitContact));
router.post('/', optionalAuthenticate, validateBody(createTicketBodySchema), asyncHandler(createTicket));
router.get('/', authenticate, asyncHandler(listTickets));
router.get('/:id', authenticate, asyncHandler(getTicket));
router.patch('/:id', authenticate, requireRoles('master_admin', 'gym_admin'), validate(updateTicketSchema), asyncHandler(updateTicket));

module.exports = router;
