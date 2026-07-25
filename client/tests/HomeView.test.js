import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

const replace = vi.fn();
vi.mock('vue-router', () => ({ useRouter: () => ({ replace }) }));

vi.mock('@/api/http.js', () => ({ http: { get: vi.fn() } }));
vi.mock('@/api/auth.js', () => ({
  authApi: { register: vi.fn(), login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}));

const { http } = await import('@/api/http.js');
const { authApi } = await import('@/api/auth.js');
const { useAuthStore } = await import('@/stores/auth.js');
const { default: HomeView } = await import('@/views/HomeView.vue');

// MotionPlugin isn't installed in tests; v-motion is stubbed to a no-op.
const mountView = () => mount(HomeView, { global: { directives: { motion: {} } } });

beforeEach(async () => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  authApi.me.mockResolvedValue({ user: { id: 1, displayName: 'Eleanor Park' } });
  await useAuthStore().fetchMe();
});

describe('HomeView', () => {
  it('reports the API as reachable on a successful health check', async () => {
    http.get.mockResolvedValue({ status: 'ok', database: 'reachable', uptime: 12 });

    const wrapper = mountView();
    await flushPromises();

    expect(http.get).toHaveBeenCalledWith('/health');
    expect(wrapper.text()).toContain('API reachable');
  });

  it('greets the signed-in user', async () => {
    http.get.mockResolvedValue({ status: 'ok', database: 'reachable', uptime: 1 });

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.text()).toContain('Eleanor Park');
  });

  it('surfaces the error message when the API is unreachable', async () => {
    http.get.mockRejectedValue(new Error('Failed to fetch'));

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.text()).toContain('API unreachable');
    expect(wrapper.text()).toContain('Failed to fetch');
  });

  it('re-checks when the button is clicked', async () => {
    http.get.mockResolvedValue({ status: 'ok', database: 'reachable', uptime: 1 });

    const wrapper = mountView();
    await flushPromises();
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Check again'))
      .trigger('click');
    await flushPromises();

    expect(http.get).toHaveBeenCalledTimes(2);
  });

  it('signs out and returns to the login screen', async () => {
    http.get.mockResolvedValue({ status: 'ok', database: 'reachable', uptime: 1 });
    authApi.logout.mockResolvedValue(null);

    const wrapper = mountView();
    await flushPromises();
    await wrapper.findAll('button').find((b) => b.text().includes('Sign out')).trigger('click');
    await flushPromises();

    expect(authApi.logout).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith({ name: 'login' });
  });
});
