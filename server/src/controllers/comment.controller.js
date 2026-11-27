const commentService = require('../services/comment.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const comments = await commentService.listComments(req.params.id, req.user);
  res.json({ success: true, data: comments });
});

const create = asyncHandler(async (req, res) => {
  const comment = await commentService.addComment(req.params.id, req.body, req.user);
  res.status(201).json({ success: true, data: comment });
});

module.exports = { list, create };
