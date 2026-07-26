import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/api/tags.js', () => ({
  tagsApi: { list: vi.fn(), create: vi.fn(), remove: vi.fn() },
}));

const { notesApi } = await import('@/api/notes.js');
const { tagsApi } = await import('@/api/tags.js');
const { useNotesStore } = await import('@/stores/notes.js');
const { useTagsStore } = await import('@/stores/tags.js');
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

  it('hides the star badge in the archived view even for a starred note', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ starred: true, archived: true })]));
    await store.setView('archived');

    const wrapper = mount(NoteList);

    expect(wrapper.find('.fill-amber-400').exists()).toBe(false);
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

  it('offers a chip to clear an active tag filter when the sidebar is collapsed', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setTagFilter('philosophy');

    const wrapper = mount(NoteList, { props: { sidebarOpen: false } });

    const clear = wrapper.get('button[title="Clear #philosophy filter"]');
    await clear.trigger('click');

    expect(store.tagFilter).toBeNull();
  });

  it('hides the tag-filter chip when the sidebar is expanded — the sidebar list already highlights it', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setTagFilter('philosophy');

    const wrapper = mount(NoteList, { props: { sidebarOpen: true } });

    expect(wrapper.find('button[title="Clear #philosophy filter"]').exists()).toBe(false);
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

describe('NoteList — search', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces text input before querying the store', async () => {
    vi.useFakeTimers();
    notesApi.list.mockResolvedValue(listOf([]));
    await store.fetchNotes();
    const wrapper = mount(NoteList);
    notesApi.list.mockClear();

    const input = wrapper.get('input[aria-label="Search notes"]');
    await input.setValue('h');
    await input.setValue('he');
    await input.setValue('hel');
    expect(notesApi.list).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(250);

    expect(notesApi.list).toHaveBeenCalledTimes(1);
    expect(store.searchQuery).toBe('hel');
  });

  it('flushes the debounce immediately on Enter', async () => {
    vi.useFakeTimers();
    notesApi.list.mockResolvedValue(listOf([]));
    await store.fetchNotes();
    const wrapper = mount(NoteList);
    notesApi.list.mockClear();

    const input = wrapper.get('input[aria-label="Search notes"]');
    await input.setValue('hello');
    await input.trigger('keydown', { key: 'Enter' });

    expect(notesApi.list).toHaveBeenCalledTimes(1);
    expect(store.searchQuery).toBe('hello');
  });

  it('shows a chip for the active search and clears it on click', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setSearchQuery('hello');

    const wrapper = mount(NoteList);
    const chip = wrapper.get('button[title="Clear search"]');
    expect(chip.text()).toContain('hello');

    await chip.trigger('click');
    await flushPromises();

    expect(store.searchQuery).toBe('');
  });

  it('shows a search-specific empty message when nothing matches', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setSearchQuery('nonexistent');

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('No notes match "nonexistent"');
  });

  it('shows a tag-specific empty message when a tag filter has no matches', async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.setTagFilter('philosophy');

    const wrapper = mount(NoteList);

    expect(wrapper.text()).toContain('No notes tagged #philosophy');
  });
});

describe('NoteList — # tag dropdown', () => {
  beforeEach(async () => {
    tagsApi.list.mockResolvedValue({
      data: [
        { id: 1, name: 'philosophy', noteCount: 2 },
        { id: 2, name: 'writing', noteCount: 1 },
      ],
    });
    await useTagsStore().fetchTags();
    notesApi.list.mockResolvedValue(listOf([]));
    await store.fetchNotes();
  });

  it('shows matching tag suggestions once "#" is typed', async () => {
    const wrapper = mount(NoteList);
    const input = wrapper.get('input[aria-label="Search notes"]');

    await input.trigger('focus');
    await input.setValue('#phi');

    expect(wrapper.text()).toContain('philosophy');
    expect(wrapper.text()).not.toContain('writing');
  });

  it('shows no suggestions before "#" is typed', async () => {
    const wrapper = mount(NoteList);
    const input = wrapper.get('input[aria-label="Search notes"]');

    await input.trigger('focus');
    await input.setValue('phi');

    expect(wrapper.findAll('li button').length).toBe(0);
  });

  it('selecting a suggestion sets the tag filter and clears the box', async () => {
    const wrapper = mount(NoteList);
    const input = wrapper.get('input[aria-label="Search notes"]');

    await input.trigger('focus');
    await input.setValue('#phi');
    await wrapper.get('li button').trigger('mousedown');
    await flushPromises();

    expect(store.tagFilter).toBe('philosophy');
    expect(wrapper.get('input[aria-label="Search notes"]').element.value).toBe('');
  });

  it('sends a live tagQuery (not a "#phi" text search) once the debounce settles', async () => {
    vi.useFakeTimers();
    const wrapper = mount(NoteList);
    const input = wrapper.get('input[aria-label="Search notes"]');
    notesApi.list.mockClear();

    await input.trigger('focus');
    await input.setValue('#phi');
    await vi.advanceTimersByTimeAsync(250);

    expect(notesApi.list).toHaveBeenCalledWith({ view: 'all', tagQuery: 'phi' }, expect.anything());
    vi.useRealTimers();
  });
});

describe('NoteList — collapsed sidebar mode', () => {
  beforeEach(async () => {
    notesApi.list.mockResolvedValue(listOf([]));
    await store.fetchNotes();
  });

  it('hides the segment control, expand button, and floating "+" when the sidebar is open', () => {
    const wrapper = mount(NoteList, { props: { sidebarOpen: true } });

    expect(wrapper.find('button[title="Expand sidebar"]').exists()).toBe(false);
    expect(wrapper.find('button[title="New note"]').exists()).toBe(false);
  });

  it('shows the expand button, segment control, and floating "+" when collapsed', () => {
    const wrapper = mount(NoteList, { props: { sidebarOpen: false } });

    expect(wrapper.find('button[title="Expand sidebar"]').exists()).toBe(true);
    expect(wrapper.find('button[title="All notes"]').exists()).toBe(true);
    expect(wrapper.find('button[title="Starred"]').exists()).toBe(true);
    expect(wrapper.find('button[title="Archive"]').exists()).toBe(true);
    expect(wrapper.find('button[title="New note"]').exists()).toBe(true);
  });

  it('emits expand-sidebar when the expand button is clicked', async () => {
    const wrapper = mount(NoteList, { props: { sidebarOpen: false } });

    await wrapper.get('button[title="Expand sidebar"]').trigger('click');

    expect(wrapper.emitted('expand-sidebar')).toHaveLength(1);
  });

  it('emits create when the floating "+" is clicked', async () => {
    const wrapper = mount(NoteList, { props: { sidebarOpen: false } });

    await wrapper.get('button[title="New note"]').trigger('click');

    expect(wrapper.emitted('create')).toHaveLength(1);
  });

  it('switches view from the segment control', async () => {
    const wrapper = mount(NoteList, { props: { sidebarOpen: false } });

    await wrapper.get('button[title="Archive"]').trigger('click');

    expect(store.view).toBe('archived');
  });

  it('moves the search box to its own row when collapsed', () => {
    const open = mount(NoteList, { props: { sidebarOpen: true } });
    const collapsed = mount(NoteList, { props: { sidebarOpen: false } });

    expect(open.get('input[aria-label="Search notes"]').exists()).toBe(true);
    expect(collapsed.get('input[aria-label="Search notes"]').exists()).toBe(true);
  });
});
