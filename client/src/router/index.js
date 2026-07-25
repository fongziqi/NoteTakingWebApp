import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '@/views/HomeView.vue';

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
  },
  // Phase 1 adds LoginView and the `requiresAuth` guard;
  // Phase 2 adds NotesView and ArchiveView.
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});
