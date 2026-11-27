import api from './client'

export const authApi = {
  login: (body) => api.post('/auth/login', body).then((r) => r.data.data),
  register: (body) => api.post('/auth/register', body).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
}

export const ticketApi = {
  list: (params) => api.get('/tickets', { params }).then((r) => r.data),
  get: (id) => api.get(`/tickets/${id}`).then((r) => r.data.data),
  create: (body) => api.post('/tickets', body).then((r) => r.data.data),
  update: (id, body) => api.patch(`/tickets/${id}`, body).then((r) => r.data.data),
  manage: (id, body) => api.patch(`/tickets/${id}/manage`, body).then((r) => r.data.data),
  remove: (id) => api.delete(`/tickets/${id}`),
  stats: () => api.get('/tickets/stats').then((r) => r.data.data),
  comments: (id) => api.get(`/tickets/${id}/comments`).then((r) => r.data.data),
  addComment: (id, body) => api.post(`/tickets/${id}/comments`, { body }).then((r) => r.data.data),
  activity: (id) => api.get(`/tickets/${id}/activity`).then((r) => r.data.data),
}

export const notificationApi = {
  list: () => api.get('/notifications').then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
}

export const adminApi = {
  users: (role) => api.get('/admin/users', { params: { role } }).then((r) => r.data.data),
  activity: (limit = 10) => api.get('/admin/activity', { params: { limit } }).then((r) => r.data.data),
}
