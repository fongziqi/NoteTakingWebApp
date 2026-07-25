import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

const replace = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({ replace }),
  useRoute: () => ({ query: {} }),
}));

vi.mock('@/api/auth.js', () => ({
  authApi: { register: vi.fn(), login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}));

const { authApi } = await import('@/api/auth.js');
const { default: LoginView } = await import('@/views/LoginView.vue');

const mountView = () => mount(LoginView, { global: { directives: { motion: {} } } });

const fillAndSubmit = async (wrapper, { email, password, displayName } = {}) => {
  if (displayName !== undefined) await wrapper.get('#displayName').setValue(displayName);
  if (email !== undefined) await wrapper.get('#email').setValue(email);
  if (password !== undefined) await wrapper.get('#password').setValue(password);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
};

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
});

describe('LoginView', () => {
  it('signs in and redirects home on success', async () => {
    authApi.login.mockResolvedValue({ user: { id: 1, displayName: 'Eleanor Park' } });
    const wrapper = mountView();

    await fillAndSubmit(wrapper, { email: 'eleanor@example.com', password: 'correct horse' });

    expect(authApi.login).toHaveBeenCalledWith({
      email: 'eleanor@example.com',
      password: 'correct horse',
    });
    expect(replace).toHaveBeenCalled();
  });

  it('shows the server message when credentials are rejected', async () => {
    authApi.login.mockRejectedValue(new Error('Incorrect email or password'));
    const wrapper = mountView();

    await fillAndSubmit(wrapper, { email: 'eleanor@example.com', password: 'wrong' });

    expect(wrapper.text()).toContain('Incorrect email or password');
    expect(replace).not.toHaveBeenCalled();
  });

  it('renders field-level errors from a 422 response', async () => {
    authApi.login.mockRejectedValue(
      Object.assign(new Error('Validation failed'), {
        status: 422,
        details: { email: 'Must be a valid email address' },
      }),
    );
    const wrapper = mountView();

    await fillAndSubmit(wrapper, { email: 'nope', password: 'whatever' });

    expect(wrapper.text()).toContain('Must be a valid email address');
  });

  it('reveals the display-name field only in register mode', async () => {
    const wrapper = mountView();

    expect(wrapper.find('#displayName').exists()).toBe(false);

    await wrapper.findAll('button[type="button"]')[1].trigger('click');

    expect(wrapper.find('#displayName').exists()).toBe(true);
  });

  it('registers with all three fields when in register mode', async () => {
    authApi.register.mockResolvedValue({ user: { id: 2, displayName: 'New Person' } });
    const wrapper = mountView();
    await wrapper.findAll('button[type="button"]')[1].trigger('click');

    await fillAndSubmit(wrapper, {
      displayName: 'New Person',
      email: 'new@example.com',
      password: 'at-least-eight',
    });

    expect(authApi.register).toHaveBeenCalledWith({
      displayName: 'New Person',
      email: 'new@example.com',
      password: 'at-least-eight',
    });
  });

  it('clears errors when switching modes', async () => {
    authApi.login.mockRejectedValue(new Error('Incorrect email or password'));
    const wrapper = mountView();
    await fillAndSubmit(wrapper, { email: 'e@example.com', password: 'wrong' });
    expect(wrapper.text()).toContain('Incorrect email or password');

    await wrapper.findAll('button[type="button"]')[1].trigger('click');

    expect(wrapper.text()).not.toContain('Incorrect email or password');
  });
});
