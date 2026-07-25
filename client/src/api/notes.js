import { http } from './http.js';

const query = (params) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
  const string = search.toString();
  return string ? `?${string}` : '';
};

export const notesApi = {
  list: (params = {}, options) => http.get(`/notes${query(params)}`, options),
  get: (id) => http.get(`/notes/${id}`),
  create: (payload) => http.post('/notes', payload),
  update: (id, patch) => http.patch(`/notes/${id}`, patch),
  remove: (id) => http.delete(`/notes/${id}`),
};
