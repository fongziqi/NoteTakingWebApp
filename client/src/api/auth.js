import { http } from './http.js';

/** One module per resource; every call goes through the shared http wrapper. */
export const authApi = {
  register: (payload) => http.post('/auth/register', payload),
  login: (credentials) => http.post('/auth/login', credentials),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),
};
