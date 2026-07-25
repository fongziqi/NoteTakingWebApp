import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/api/auth.js', () => ({
  authApi: { register: vi.fn(), login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}));

const { notesApi } = await import('@/api/notes.js');
const { authApi } = await import('@/api/auth.js');
const { useNotesStore } = await import('@/stores/notes.js');
const { useAuthStore } = await import('@/stores/auth.js');
const { default: AppSidebar } = await import('@/components/AppSidebar.vue');

const countsOf = (all, starred, archived) => {
  notesApi.list
    .mockResolvedValueOnce({ data: [], meta: { total: all, limit: 1, offset: 0 } })
    .mockResolvedValueOnce({ data: [], meta: { total: starred, limit: 1, offset: 0 } })
    .mockResolvedValueOnce({ data: [], meta: { total: archived, limit: 1, offset: 0 } });
};

let notes;

beforeEach(async () => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  authApi.me.mockResolvedValue({ user: { id: 1, displayName: 'Eleanor Park' } });
  await useAuthStore().fetchMe();
  notes = useNotesStore();
});

describe('AppSidebar', () => {
  it('pluralises the note count correctly', async () => {
    countsOf(1, 0, 0);
    await notes.refreshCounts();
    expect(mount(AppSidebar).text()).toContain('1 note');

    countsOf(2, 0, 0);
    await notes.refreshCounts();
    expect(mount(AppSidebar).text()).toContain('2 notes');
  });

  it('says "0 notes", not "0 note"', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();

    expect(mount(AppSidebar).text()).toContain('0 notes');
  });

  it('shows the per-view counts from the server', async () => {
    countsOf(7, 2, 3);
    await notes.refreshCounts();

    const text = mount(AppSidebar).text();
    expect(text).toContain('All notes');
    expect(text).toContain('Starred');
    expect(text).toContain('Archive');
    expect(notes.counts).toEqual({ all: 7, starred: 2, archived: 3 });
  });

  it('switches view when a nav item is clicked', async () => {
    countsOf(1, 1, 1);
    await notes.refreshCounts();
    notesApi.list.mockResolvedValue({ data: [], meta: { total: 0, limit: 50, offset: 0 } });
    const wrapper = mount(AppSidebar);

    await wrapper.findAll('nav button')[2].trigger('click');

    expect(notes.view).toBe('archived');
  });

  it('emits create and sign-out rather than acting directly', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();
    const wrapper = mount(AppSidebar);

    await wrapper.findAll('button').find((b) => b.text().includes('New note')).trigger('click');
    await wrapper.get('button[title="Sign out"]').trigger('click');

    expect(wrapper.emitted('create')).toHaveLength(1);
    expect(wrapper.emitted('sign-out')).toHaveLength(1);
  });

  it('shows the signed-in user’s initial', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();

    expect(mount(AppSidebar).text()).toContain('E');
  });
});
