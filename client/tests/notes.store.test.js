import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

const { notesApi } = await import('@/api/notes.js');
const { useNotesStore } = await import('@/stores/notes.js');

const makeNote = (overrides = {}) => ({
  id: 1,
  title: 'On attention',
  body: 'Writing is thinking.',
  colorFrom: '#8b5cf6',
  colorTo: '#d946ef',
  starred: false,
  archived: false,
  tags: [],
  createdAt: 1000,
  updatedAt: 2000,
  ...overrides,
});

const listOf = (data) => ({ data, meta: { total: data.length, limit: 50, offset: 0 } });

beforeEach(() => {
  setActivePinia(createPinia());
  vi.clearAllMocks();
  notesApi.list.mockResolvedValue(listOf([]));
});

describe('notes store — loading', () => {
  it('loads notes and selects the first one', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    const store = useNotesStore();

    await store.fetchNotes();

    expect(store.notes).toHaveLength(2);
    expect(store.selectedId).toBe(1);
    expect(store.selected.id).toBe(1);
  });

  it('keeps the current selection when it survives a refresh', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    const store = useNotesStore();
    await store.fetchNotes();
    store.select(2);

    await store.fetchNotes();

    expect(store.selectedId).toBe(2);
  });

  it('records the error and clears the list when loading fails', async () => {
    notesApi.list.mockRejectedValue(new Error('Network down'));
    const store = useNotesStore();

    await store.fetchNotes();

    expect(store.error).toBe('Network down');
    expect(store.notes).toEqual([]);
    expect(store.selectedId).toBeNull();
  });

  it('reads per-view totals from the server', async () => {
    notesApi.list
      .mockResolvedValueOnce({ data: [], meta: { total: 7, limit: 1, offset: 0 } })
      .mockResolvedValueOnce({ data: [], meta: { total: 2, limit: 1, offset: 0 } })
      .mockResolvedValueOnce({ data: [], meta: { total: 3, limit: 1, offset: 0 } });
    const store = useNotesStore();

    await store.refreshCounts();

    expect(store.counts).toEqual({ all: 7, starred: 2, archived: 3 });
  });
});

describe('notes store — optimistic updates', () => {
  it('applies a change immediately, before the server responds', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1, starred: false })]));
    const store = useNotesStore();
    await store.fetchNotes();

    let resolveUpdate;
    notesApi.update.mockReturnValue(new Promise((resolve) => (resolveUpdate = resolve)));

    const pending = store.updateNote(1, { title: 'Renamed' });
    // Not awaited yet — the local state should already reflect the change.
    expect(store.notes[0].title).toBe('Renamed');

    resolveUpdate({ note: makeNote({ id: 1, title: 'Renamed' }) });
    await pending;
    expect(store.notes[0].title).toBe('Renamed');
  });

  it('rolls back to the previous value when the server rejects the change', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1, title: 'Original' })]));
    const store = useNotesStore();
    await store.fetchNotes();

    notesApi.update.mockRejectedValue(new Error('Conflict'));

    await expect(store.updateNote(1, { title: 'Broken' })).rejects.toThrow('Conflict');
    expect(store.notes[0].title).toBe('Original');
    expect(store.error).toBe('Conflict');
  });

  it('refetches after starring, since it changes which view a note belongs to', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));
    notesApi.update.mockResolvedValue({ note: makeNote({ id: 1, starred: true }) });
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.updateNote(1, { starred: true });

    expect(notesApi.list).toHaveBeenCalled();
  });

  it('does not refetch for a plain title edit', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));
    notesApi.update.mockResolvedValue({ note: makeNote({ id: 1, title: 'Edited' }) });
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.updateNote(1, { title: 'Edited' });

    expect(notesApi.list).not.toHaveBeenCalled();
  });
});

describe('notes store — create and delete', () => {
  it('prepends a new note and selects it', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));
    const store = useNotesStore();
    await store.fetchNotes();

    notesApi.create.mockResolvedValue({ note: makeNote({ id: 99, title: '' }) });
    await store.createNote();

    expect(store.notes[0].id).toBe(99);
    expect(store.selectedId).toBe(99);
  });

  it('switches to "all" before creating, so the note is visible from the starred/archived view', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1, starred: true })]));
    const store = useNotesStore();
    await store.setView('starred');
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));

    notesApi.create.mockResolvedValue({ note: makeNote({ id: 99, title: '' }) });
    await store.createNote();

    expect(store.view).toBe('all');
    expect(store.notes[0].id).toBe(99);
    expect(store.selectedId).toBe(99);
  });

  it('clears an active tag filter before creating too', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1, tags: ['philosophy'] })]));
    const store = useNotesStore();
    await store.setTagFilter('philosophy');
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));

    notesApi.create.mockResolvedValue({ note: makeNote({ id: 99, title: '' }) });
    await store.createNote();

    expect(store.tagFilter).toBeNull();
    expect(store.notes[0].id).toBe(99);
  });

  it('does not re-browse the list on create when already on "all" unfiltered', async () => {
    // refreshCounts always makes exactly 3 calls (one per view, limit:1) — a
    // 4th would mean createNote also re-ran a full fetchNotes unnecessarily.
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    notesApi.create.mockResolvedValue({ note: makeNote({ id: 99, title: '' }) });
    await store.createNote();

    expect(notesApi.list).toHaveBeenCalledTimes(3);
  });

  it('removes a note immediately and moves the selection on', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    notesApi.remove.mockResolvedValue(null);
    const store = useNotesStore();
    await store.fetchNotes();

    await store.removeNote(1);

    expect(store.notes.map((n) => n.id)).toEqual([2]);
    expect(store.selectedId).toBe(2);
  });

  it('restores the note when the delete fails', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    notesApi.remove.mockRejectedValue(new Error('Server error'));
    const store = useNotesStore();
    await store.fetchNotes();

    await expect(store.removeNote(1)).rejects.toThrow('Server error');
    expect(store.notes.map((n) => n.id).sort()).toEqual([1, 2]);
  });
});

describe('notes store — views', () => {
  it('switches view, clears the selection, and refetches', async () => {
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 5, archived: true })]));

    await store.setView('archived');

    expect(store.view).toBe('archived');
    // Second argument carries the AbortSignal used to cancel superseded fetches.
    expect(notesApi.list).toHaveBeenCalledWith({ view: 'archived' }, expect.anything());
  });

  it('ignores a switch to the view already active', async () => {
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.setView('all');

    expect(notesApi.list).not.toHaveBeenCalled();
  });

  it('reset clears everything back to defaults', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 })]));
    const store = useNotesStore();
    await store.fetchNotes();

    store.reset();

    expect(store.notes).toEqual([]);
    expect(store.selectedId).toBeNull();
    expect(store.view).toBe('all');
  });
});

describe('notes store — search', () => {
  it('passes the trimmed query to the server', async () => {
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.setSearchQuery('  hello world  ');

    expect(store.searchQuery).toBe('hello world');
    expect(notesApi.list).toHaveBeenCalledWith(
      { view: 'all', q: 'hello world' },
      expect.anything(),
    );
  });

  it('omits q entirely once the search is cleared', async () => {
    const store = useNotesStore();
    await store.setSearchQuery('hello');
    notesApi.list.mockClear();

    await store.setSearchQuery('');

    expect(store.searchQuery).toBe('');
    expect(notesApi.list).toHaveBeenCalledWith({ view: 'all' }, expect.anything());
  });

  it('combines the search query with an active tag filter', async () => {
    const store = useNotesStore();
    await store.setTagFilter('philosophy');
    notesApi.list.mockClear();

    await store.setSearchQuery('attention');

    expect(notesApi.list).toHaveBeenCalledWith(
      { view: 'all', tag: 'philosophy', q: 'attention' },
      expect.anything(),
    );
  });

  it('drops the search query when the view changes', async () => {
    const store = useNotesStore();
    await store.setSearchQuery('attention');

    await store.setView('archived');

    expect(store.searchQuery).toBe('');
  });

  it('reset clears the search query too', async () => {
    const store = useNotesStore();
    await store.setSearchQuery('attention');

    store.reset();

    expect(store.searchQuery).toBe('');
  });
});

describe('notes store — # live tag search', () => {
  it('detects a leading # and exposes the text after it', async () => {
    const store = useNotesStore();

    await store.setSearchQuery('#phi');

    expect(store.isTagSearch).toBe(true);
    expect(store.tagSearchText).toBe('phi');
  });

  it('is not a tag search without a leading #', async () => {
    const store = useNotesStore();

    await store.setSearchQuery('philosophy');

    expect(store.isTagSearch).toBe(false);
    expect(store.tagSearchText).toBe('');
  });

  it('sends tagQuery instead of q while in tag-search mode', async () => {
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.setSearchQuery('#phi');

    expect(notesApi.list).toHaveBeenCalledWith({ view: 'all', tagQuery: 'phi' }, expect.anything());
  });

  it('sends nothing extra for a bare "#" with no text after it', async () => {
    const store = useNotesStore();
    await store.fetchNotes();
    notesApi.list.mockClear();

    await store.setSearchQuery('#');

    expect(notesApi.list).toHaveBeenCalledWith({ view: 'all' }, expect.anything());
  });

  it('combines tagQuery with a committed exact tag filter', async () => {
    const store = useNotesStore();
    await store.setTagFilter('philosophy');
    notesApi.list.mockClear();

    await store.setSearchQuery('#wri');

    expect(notesApi.list).toHaveBeenCalledWith(
      { view: 'all', tag: 'philosophy', tagQuery: 'wri' },
      expect.anything(),
    );
  });

  it('selectSearchTag commits the tag filter and clears the search box', async () => {
    const store = useNotesStore();
    await store.setSearchQuery('#phi');
    notesApi.list.mockClear();

    await store.selectSearchTag('philosophy');

    expect(store.tagFilter).toBe('philosophy');
    expect(store.searchQuery).toBe('');
    expect(store.isTagSearch).toBe(false);
    expect(notesApi.list).toHaveBeenCalledWith({ view: 'all', tag: 'philosophy' }, expect.anything());
  });

  it('selectSearchTag always sets, unlike setTagFilter which toggles', async () => {
    const store = useNotesStore();
    await store.selectSearchTag('philosophy');

    await store.selectSearchTag('philosophy');

    expect(store.tagFilter).toBe('philosophy');
  });
});

describe('notes store — request cancellation', () => {
  it('a slower earlier fetch does not clobber a faster later one', async () => {
    const store = useNotesStore();
    let resolveFirst;
    let resolveSecond;
    notesApi.list
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockImplementationOnce(() => new Promise((resolve) => (resolveSecond = resolve)));

    const first = store.setSearchQuery('first');
    const second = store.setSearchQuery('second');

    // Resolve out of order: the later request's response arrives first.
    resolveSecond(listOf([makeNote({ id: 2, title: 'second result' })]));
    await second;
    resolveFirst(listOf([makeNote({ id: 1, title: 'first result' })]));
    await first;

    expect(store.notes.map((note) => note.title)).toEqual(['second result']);
    expect(store.searchQuery).toBe('second');
  });

  it('discards an aborted, superseded request without surfacing an error', async () => {
    const store = useNotesStore();
    let rejectFirst;
    notesApi.list
      .mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectFirst = reject)))
      .mockResolvedValueOnce(listOf([makeNote({ id: 2, title: 'second result' })]));

    const first = store.setSearchQuery('first');
    const second = store.setSearchQuery('second');
    await second;

    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';
    rejectFirst(abortError);
    await first;

    expect(store.error).toBe('');
    expect(store.notes.map((note) => note.title)).toEqual(['second result']);
  });
});
