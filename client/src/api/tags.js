import { http } from './http.js';

export const tagsApi = {
  list: () => http.get('/tags'),
  create: (name) => http.post('/tags', { name }),
  remove: (id) => http.delete(`/tags/${id}`),
};
