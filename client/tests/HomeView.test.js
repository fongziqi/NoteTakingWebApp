import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';

vi.mock('@/api/http.js', () => ({
  http: { get: vi.fn() },
}));

const { http } = await import('@/api/http.js');
const { default: HomeView } = await import('@/views/HomeView.vue');

// MotionPlugin isn't installed in tests; v-motion is stubbed to a no-op.
const mountView = () => mount(HomeView, { global: { directives: { motion: {} } } });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('HomeView', () => {
  it('reports the API as reachable on a successful health check', async () => {
    http.get.mockResolvedValue({ status: 'ok', database: 'reachable', uptime: 12 });

    const wrapper = mountView();
    await flushPromises();

    expect(http.get).toHaveBeenCalledWith('/health');
    expect(wrapper.text()).toContain('API reachable');
    expect(wrapper.text()).toContain('reachable');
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
    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(http.get).toHaveBeenCalledTimes(2);
  });
});
