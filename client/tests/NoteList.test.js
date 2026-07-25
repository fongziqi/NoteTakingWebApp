import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

const { notesApi } = await import('@/api/notes.js');
const { useNotesStore } = await import('@/stores/notes.js');
const { default: NoteList } = await import('@/components/NoteList.vue');

const makeNote = (overrides = {}) => ({
  id: 1,
  title: 'On attention',
  body: 'Writing is thinking.',
  colorFrom: '#8b5cf6',
  colorTo: '#d946ef',
  starred: false,
  archived: false,
  tags: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
  ...overrides,
});

const listOf = (data) => ({ data, meta: { total: data.length, limit: 50, offset: 0 } });

let store;

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  store = useNotesStore();
});

describe('NoteList', () => {
  it('renders a row per note with its title and preview', async () => {
    notesApi.list.mockResolvedValue(
      listOf([makeNote({ id: 1, title: 'First' }), makeNote({ id: 2, title: 'Second' })]),
    );
    await store.fetchNotes();

    const wrapper = mount(NoteList);

    expect(wrapper.findAll('li')).toHaveLength(2);
    expect(wrapper.text()).toContain('First');
    expect(wrapper.text()).toContain('Writing is thinking.');
  });

  it('falls back to "Untitled" for a note with no title', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ title: '' })]));
    await store.fetchNotes();

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('Untitled');
  });

  it('selects a note when its row is clicked', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    await store.fetchNotes();
    const wrapper = mount(NoteList);

    await wrapper.findAll('li')[1].get('button').trigger('click');

    expect(store.selectedId).toBe(2);
  });

  it('marks a starred note', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ starred: true })]));
    await store.fetchNotes();

    const wrapper = mount(NoteList);

    expect(wrapper.find('.fill-amber-400').exists()).toBe(true);
  });

  it('shows a view-specific empty state', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.fetchNotes();

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('No notes yet');
  });

  it('shows the archive empty state when that view is active', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setView('archived');

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('Nothing archived');
  });

  it('shows up to two tag chips on a row', async () => {
    notesApi.list.mockResolvedValue(
      listOf([makeNote({ tags: ['philosophy', 'writing', 'research'] })]),
    );
    await store.fetchNotes();

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('#philosophy');
    expect(wrapper.text()).toContain('#writing');
    expect(wrapper.text()).not.toContain('#research');
  });

  it('offers a chip to clear an active tag filter', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setTagFilter('philosophy');

    const wrapper = mount(NoteList);

    const clear = wrapper.get('button[title="Clear #philosophy filter"]');
    await clear.trigger('click');

    expect(store.tagFilter).toBeNull();
  });

  it('surfaces a load error instead of an empty list', async () => {
    notesApi.list.mockRejectedValue(new Error('Network down'));
    await store.fetchNotes();

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('Network down');
  });

  it('pluralises the note count', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));
    await store.fetchNotes();
    expect(mount(NoteList).text()).toContain('1 note');

    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    await store.fetchNotes();
    expect(mount(NoteList).text()).toContain('2 notes');
  });
});
