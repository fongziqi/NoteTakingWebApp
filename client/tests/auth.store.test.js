import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/auth.js', () => ({
  authApi: { register: vi.fn(), login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}));

const { authApi } = await import('@/api/auth.js');
const { useAuthStore } = await import('@/stores/auth.js');

const eleanor = { id: 1, email: 'eleanor@example.com', displayName: 'Eleanor Park' };

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
});

describe('auth store', () => {
  it('starts idle and unauthenticated', () => {
    const auth = useAuthStore();

    expect(auth.status).toBe('idle');
    expect(auth.isReady).toBe(false);
    expect(auth.isAuthenticated).toBe(false);
  });

  it('populates the user from an existing session', async () => {
    authApi.me.mockResolvedValue({ user: eleanor });
    const auth = useAuthStore();

    await auth.fetchMe();

    expect(auth.user).toEqual(eleanor);
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.isReady).toBe(true);
  });

  it('treats a 401 from /me as "signed out", not an error', async () => {
    authApi.me.mockRejectedValue(Object.assign(new Error('Unauthorized'), { status: 401 }));
    const auth = useAuthStore();

    await expect(auth.fetchMe()).resolves.toBeUndefined();
    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    // Still ready: the session question has been answered.
    expect(auth.isReady).toBe(true);
  });

  it('stores the user after a successful login', async () => {
    authApi.login.mockResolvedValue({ user: eleanor });
    const auth = useAuthStore();

    await auth.login({ email: eleanor.email, password: 'correct horse battery' });

    expect(auth.isAuthenticated).toBe(true);
    expect(auth.user).toEqual(eleanor);
  });

  it('propagates a failed login and leaves the user signed out', async () => {
    authApi.login.mockRejectedValue(new Error('Incorrect email or password'));
    const auth = useAuthStore();

    await expect(auth.login({ email: 'x@y.z', password: 'nope' })).rejects.toThrow(
      'Incorrect email or password',
    );
    expect(auth.isAuthenticated).toBe(false);
  });

  it('signs the user in immediately after registering', async () => {
    authApi.register.mockResolvedValue({ user: eleanor });
    const auth = useAuthStore();

    await auth.register({ ...eleanor, password: 'correct horse battery' });

    expect(auth.isAuthenticated).toBe(true);
  });

  it('clears the user on logout', async () => {
    authApi.me.mockResolvedValue({ user: eleanor });
    authApi.logout.mockResolvedValue(null);
    const auth = useAuthStore();
    await auth.fetchMe();

    await auth.logout();

    expect(auth.user).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    expect(authApi.logout).toHaveBeenCalledOnce();
  });
});
