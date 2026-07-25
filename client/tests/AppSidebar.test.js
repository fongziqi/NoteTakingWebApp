import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/api/auth.js', () => ({
  authApi: { register: vi.fn(), login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}));
vi.mock('@/api/tags.js', () => ({
  tagsApi: { list: vi.fn(), create: vi.fn(), remove: vi.fn() },
}));

const { notesApi } = await import('@/api/notes.js');
const { authApi } = await import('@/api/auth.js');
const { tagsApi } = await import('@/api/tags.js');
const { useNotesStore } = await import('@/stores/notes.js');
const { useAuthStore } = await import('@/stores/auth.js');
const { useTagsStore } = await import('@/stores/tags.js');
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

  it('emits collapse rather than hiding itself', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();
    const wrapper = mount(AppSidebar, { props: { open: true } });

    await wrapper.get('button[title="Collapse sidebar"]').trigger('click');

    expect(wrapper.emitted('collapse')).toHaveLength(1);
  });

  it('shrinks its width to 0 when open is false', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();

    const wrapper = mount(AppSidebar, { props: { open: false } });

    expect(wrapper.element.style.width).toBe('0px');
  });

  it('deletes a tag via its hover-revealed delete button', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();
    tagsApi.list.mockResolvedValue({
      data: [{ id: 1, name: 'philosophy', noteCount: 2 }],
    });
    tagsApi.remove.mockResolvedValue(null);
    const tags = useTagsStore();
    await tags.fetchTags();
    const wrapper = mount(AppSidebar);

    await wrapper.get('button[aria-label="Delete tag philosophy"]').trigger('click');

    expect(tagsApi.remove).toHaveBeenCalledWith(1);
    expect(tags.tags).toHaveLength(0);
  });

  it('shows the note count and keeps the delete button in the same slot', async () => {
    countsOf(0, 0, 0);
    await notes.refreshCounts();
    tagsApi.list.mockResolvedValue({
      data: [{ id: 1, name: 'philosophy', noteCount: 2 }],
    });
    const tags = useTagsStore();
    await tags.fetchTags();
    const wrapper = mount(AppSidebar);

    expect(wrapper.text()).toContain('2');
    const deleteButton = wrapper.get('button[aria-label="Delete tag philosophy"]');
    const countLabel = wrapper.get('span.group-hover\\:opacity-0');

    // Same fixed-size box, not two elements competing for width.
    expect(deleteButton.element.parentElement).toBe(countLabel.element.parentElement);
    expect(deleteButton.classes()).toContain('opacity-0');
    expect(countLabel.text()).toBe('2');
  });
});
