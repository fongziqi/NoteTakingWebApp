import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth.js';
import LoginView from '@/views/LoginView.vue';
import HomeView from '@/views/HomeView.vue';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { requiresGuest: true },
  },
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { requiresAuth: true },
  },
  // Phase 2 adds NotesView and ArchiveView.
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

/**
 * Resolves the session once before the first navigation, then gates routes on
 * their `requiresAuth` / `requiresGuest` meta.
 */
router.beforeEach(async (to) => {
  const auth = useAuthStore();

  if (!auth.isReady) {
    await auth.fetchMe();
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  if (to.meta.requiresGuest && auth.isAuthenticated) {
    return { name: 'home' };
  }

  return true;
});
