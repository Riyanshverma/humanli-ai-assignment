const ticketService = require('../services/ticket.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await ticketService.listTickets(req.query, req.user);
  res.json({ success: true, data: items, pagination });
});

const create = asyncHandler(async (req, res) => {
  const ticket = await ticketService.createTicket(req.body, req.user);
  res.status(201).json({ success: true, data: ticket });
});

const getOne = asyncHandler(async (req, res) => {
  const ticket = await ticketService.getOne(req.params.id, req.user);
  res.json({ success: true, data: ticket });
});

const update = asyncHandler(async (req, res) => {
  const ticket = await ticketService.updateTicket(req.params.id, req.body, req.user);
  res.json({ success: true, data: ticket });
});

const manage = asyncHandler(async (req, res) => {
  const ticket = await ticketService.manageTicket(req.params.id, req.body, req.user);
  res.json({ success: true, data: ticket });
});

const remove = asyncHandler(async (req, res) => {
  await ticketService.deleteTicket(req.params.id, req.user);
  res.status(204).end();
});

const activity = asyncHandler(async (req, res) => {
  const logs = await ticketService.getActivity(req.params.id, req.user);
  res.json({ success: true, data: logs });
});

const stats = asyncHandler(async (req, res) => {
  const data = await ticketService.getStats(req.user);
  res.json({ success: true, data });
});

module.exports = { list, create, getOne, update, manage, remove, activity, stats };
