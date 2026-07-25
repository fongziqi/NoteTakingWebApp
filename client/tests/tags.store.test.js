import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/tags.js', () => ({
  tagsApi: { list: vi.fn(), create: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

const { tagsApi } = await import('@/api/tags.js');
const { notesApi } = await import('@/api/notes.js');
const { useTagsStore } = await import('@/stores/tags.js');
const { useNotesStore } = await import('@/stores/notes.js');

const tagRows = [
  { id: 1, name: 'philosophy', noteCount: 3 },
  { id: 2, name: 'writing', noteCount: 1 },
];

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
});

describe('tags store', () => {
  it('loads tags with their counts', async () => {
    tagsApi.list.mockResolvedValue({ data: tagRows });
    const store = useTagsStore();

    await store.fetchTags();

    expect(store.tags).toHaveLength(2);
    expect(store.tags[0].noteCount).toBe(3);
  });

  it('exposes just the names for autocomplete', async () => {
    tagsApi.list.mockResolvedValue({ data: tagRows });
    const store = useTagsStore();

    await store.fetchTags();

    expect(store.names).toEqual(['philosophy', 'writing']);
  });

  it('records an error rather than throwing when loading fails', async () => {
    tagsApi.list.mockRejectedValue(new Error('Network down'));
    const store = useTagsStore();

    await expect(store.fetchTags()).resolves.toBeUndefined();
    expect(store.error).toBe('Network down');
  });

  it('removes a tag optimistically', async () => {
    tagsApi.list.mockResolvedValue({ data: tagRows });
    tagsApi.remove.mockResolvedValue(null);
    const store = useTagsStore();
    await store.fetchTags();

    await store.removeTag(1);

    expect(store.tags.map((tag) => tag.id)).toEqual([2]);
  });

  it('restores the tag when the delete fails', async () => {
    tagsApi.list.mockResolvedValue({ data: tagRows });
    tagsApi.remove.mockRejectedValue(new Error('Server error'));
    const store = useTagsStore();
    await store.fetchTags();

    await expect(store.removeTag(1)).rejects.toThrow('Server error');
    expect(store.tags).toHaveLength(2);
  });
});

describe('notes store — tag filtering', () => {
  beforeEach(() => {
    notesApi.list.mockResolvedValue({ data: [], meta: { total: 0, limit: 50, offset: 0 } });
  });

  it('passes the tag to the server rather than filtering locally', async () => {
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.setTagFilter('philosophy');

    expect(store.tagFilter).toBe('philosophy');
    // Second argument carries the AbortSignal used to cancel superseded fetches.
    expect(notesApi.list).toHaveBeenCalledWith(
      { view: 'all', tag: 'philosophy' },
      expect.anything(),
    );
  });

  it('clears the filter when the active tag is clicked again', async () => {
    const store = useNotesStore();
    await store.setTagFilter('philosophy');

    await store.setTagFilter('philosophy');

    expect(store.tagFilter).toBeNull();
  });

  it('drops the tag filter when the view changes', async () => {
    const store = useNotesStore();
    await store.setTagFilter('philosophy');

    await store.setView('archived');

    expect(store.tagFilter).toBeNull();
    expect(notesApi.list).toHaveBeenLastCalledWith({ view: 'archived' }, expect.anything());
  });

  it('still refetches when re-selecting the current view to clear a tag', async () => {
    const store = useNotesStore();
    await store.setTagFilter('philosophy');
    notesApi.list.mockClear();

    await store.setView('all');

    expect(notesApi.list).toHaveBeenCalled();
    expect(store.tagFilter).toBeNull();
  });

  it('reset clears the tag filter too', async () => {
    const store = useNotesStore();
    await store.setTagFilter('philosophy');

    store.reset();

    expect(store.tagFilter).toBeNull();
  });
});
