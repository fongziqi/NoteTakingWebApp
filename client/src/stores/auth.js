import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { authApi } from '@/api/auth.js';

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  /** 'idle' until the session has been checked once; then 'ready'. */
  const status = ref('idle');

  const isAuthenticated = computed(() => user.value !== null);
  const isReady = computed(() => status.value === 'ready');

  /**
   * Resolves the current session. Safe to call repeatedly — a 401 simply means
   * nobody is signed in, which is a normal state rather than an error.
   */
  async function fetchMe() {
    try {
      const { user: current } = await authApi.me();
      user.value = current;
    } catch {
      user.value = null;
    } finally {
      status.value = 'ready';
    }
  }

  async function login(credentials) {
    const { user: current } = await authApi.login(credentials);
    user.value = current;
    status.value = 'ready';
    return current;
  }

  async function register(payload) {
    const { user: current } = await authApi.register(payload);
    user.value = current;
    status.value = 'ready';
    return current;
  }

  async function logout() {
    await authApi.logout();
    user.value = null;
  }

  return { user, status, isAuthenticated, isReady, fetchMe, login, register, logout };
});
