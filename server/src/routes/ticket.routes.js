const express = require('express');
const tickets = require('../controllers/ticket.controller');
const comments = require('../controllers/comment.controller');
const ticketSchemas = require('../validators/ticket.validators');
const commentSchemas = require('../validators/comment.validators');
const { validate, validateId } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);

router
  .route('/')
  .get(validate(ticketSchemas.listQuery, 'query'), tickets.list)
  .post(validate(ticketSchemas.create), tickets.create);

// must come before /:id
router.get('/stats', tickets.stats);

router.use('/:id', validateId('id'));

router
  .route('/:id')
  .get(tickets.getOne)
  .patch(validate(ticketSchemas.update), tickets.update)
  .delete(tickets.remove);

router.patch(
  '/:id/manage',
  authorize(ROLES.ADMIN),
  validate(ticketSchemas.adminUpdate),
  tickets.manage
);

router
  .route('/:id/comments')
  .get(comments.list)
  .post(validate(commentSchemas.create), comments.create);

router.get('/:id/activity', tickets.activity);

module.exports = router;
