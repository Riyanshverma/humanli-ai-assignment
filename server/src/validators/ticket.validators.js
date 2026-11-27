const { z } = require('zod');
const { idSchema } = require('../middleware/validate');
const {
  TICKET_STATUS,
  TICKET_PRIORITY,
  TICKET_CATEGORY,
} = require('../utils/constants');

const status = z.enum(Object.values(TICKET_STATUS));
const priority = z.enum(Object.values(TICKET_PRIORITY));
const category = z.enum(Object.values(TICKET_CATEGORY));

const create = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(150),
  description: z.string().trim().min(10, 'Please describe the issue in a bit more detail').max(5000),
  category: category.optional(),
  priority: priority.optional(),
});

// what the ticket owner may change
const update = create
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

// what an admin may change
const adminUpdate = z
  .object({
    status: status.optional(),
    priority: priority.optional(),
    assignedTo: idSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

const sortable = ['createdAt', 'updatedAt', 'priority', 'title'];

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: status.optional(),
  priority: priority.optional(),
  category: category.optional(),
  assignedTo: z.union([idSchema, z.literal('me'), z.literal('none')]).optional(),
  createdBy: idSchema.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z
    .string()
    .regex(new RegExp(`^-?(${sortable.join('|')})$`), `Sort by one of: ${sortable.join(', ')}`)
    .default('-createdAt'),
});

module.exports = { create, update, adminUpdate, listQuery };
