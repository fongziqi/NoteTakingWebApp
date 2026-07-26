import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { notesApi } from '@/api/notes.js';

const VIEWS = ['all', 'starred', 'archived'];

export const useNotesStore = defineStore('notes', () => {
  const notes = ref([]);
  const counts = ref({ all: 0, starred: 0, archived: 0 });
  const selectedId = ref(null);
  const view = ref('all');
  /** Active tag name, or null. Narrows the current view rather than replacing it. */
  const tagFilter = ref(null);
  /** Free-text search query, or ''. Narrows the current view alongside the tag. */
  const searchQuery = ref('');
  const loading = ref(false);
  const error = ref('');

  const selected = computed(() => notes.value.find((note) => note.id === selectedId.value) ?? null);

  /**
   * A leading "#" turns the search box into a live tag filter rather than a
   * text search — e.g. "#wri" matches any note carrying a tag containing
   * "wri", updating the list as you type. Exposed so the search box can
   * derive its suggestion dropdown from the same single source of truth.
   */
  const isTagSearch = computed(() => searchQuery.value.trim().startsWith('#'));
  const tagSearchText = computed(() =>
    isTagSearch.value ? searchQuery.value.trim().slice(1).trim() : '',
  );

  /** Keeps the list ordered the way the server does: newest edit first. */
  const sortByRecent = (list) => [...list].sort((a, b) => b.updatedAt - a.updatedAt);

  // A monotonic id plus an AbortController guard against a slow, superseded
  // fetch (e.g. an earlier search keystroke) overwriting a newer one's result.
  let requestId = 0;
  let activeController = null;

  async function fetchNotes() {
    const thisRequest = ++requestId;
    activeController?.abort();
    const controller = new AbortController();
    activeController = controller;

    loading.value = true;
    error.value = '';
    try {
      const { data } = await notesApi.list(
        {
          view: view.value,
          ...(tagFilter.value ? { tag: tagFilter.value } : {}),
          ...(isTagSearch.value && tagSearchText.value ? { tagQuery: tagSearchText.value } : {}),
          ...(!isTagSearch.value && searchQuery.value ? { q: searchQuery.value } : {}),
        },
        { signal: controller.signal },
      );

      if (thisRequest !== requestId) return; // superseded — a newer fetch owns the state now

      notes.value = data;

      // Keep a valid selection: the previous note if it survived, else the first.
      if (!data.some((note) => note.id === selectedId.value)) {
        selectedId.value = data[0]?.id ?? null;
      }
    } catch (caught) {
      if (caught.name === 'AbortError' || thisRequest !== requestId) return;
      error.value = caught.message;
      notes.value = [];
      selectedId.value = null;
    } finally {
      if (thisRequest === requestId) loading.value = false;
    }
  }

  /** One cheap request per view; the server owns the totals. */
  async function refreshCounts() {
    const results = await Promise.all(
      VIEWS.map((name) => notesApi.list({ view: name, limit: 1 }).catch(() => null)),
    );

    counts.value = Object.fromEntries(
      VIEWS.map((name, index) => [name, results[index]?.meta.total ?? counts.value[name]]),
    );
  }

  async function setView(next) {
    const noFilters = tagFilter.value === null && searchQuery.value === '';
    if (view.value === next && noFilters) return;
    view.value = next;
    // Switching view starts a fresh browse; stale narrowing would confuse.
    tagFilter.value = null;
    searchQuery.value = '';
    selectedId.value = null;
    await fetchNotes();
  }

  /** Clicking the active tag again clears the filter. */
  async function setTagFilter(name) {
    tagFilter.value = tagFilter.value === name ? null : name;
    selectedId.value = null;
    await fetchNotes();
  }

  /** Called from the (debounced) search box; empty string clears the search. */
  async function setSearchQuery(query) {
    searchQuery.value = query.trim();
    selectedId.value = null;
    await fetchNotes();
  }

  /**
   * Picking a tag suggestion from the "#" dropdown commits it as an exact
   * filter and clears the search box — always sets (never toggles), so
   * picking the same suggestion twice is a harmless no-op re-fetch.
   */
  async function selectSearchTag(name) {
    tagFilter.value = name;
    searchQuery.value = '';
    selectedId.value = null;
    await fetchNotes();
  }

  function select(id) {
    selectedId.value = id;
  }

  /**
   * A fresh note is never starred, archived, or tagged, so it can't actually
   * live in the starred/archived view or under an active tag/search filter.
   * Reset to a plain "All notes" browse first — otherwise the optimistic
   * prepend below would show it somewhere it doesn't belong until the next
   * fetch quietly dropped it.
   */
  async function createNote() {
    if (view.value !== 'all' || tagFilter.value !== null || searchQuery.value !== '') {
      await setView('all');
    }

    const { note } = await notesApi.create({ title: '', body: '' });
    notes.value = [note, ...notes.value];
    selectedId.value = note.id;
    await refreshCounts();
    return note;
  }

  /**
   * Applies the patch locally first so the interface responds immediately, then
   * reconciles with the server. A failure restores the previous values.
   */
  async function updateNote(id, patch) {
    const index = notes.value.findIndex((note) => note.id === id);
    if (index === -1) return null;

    const previous = notes.value[index];
    notes.value[index] = { ...previous, ...patch };

    try {
      const { note } = await notesApi.update(id, patch);
      const current = notes.value.findIndex((item) => item.id === id);
      if (current !== -1) notes.value[current] = note;

      // Archiving or starring moves a note in or out of the current view.
      if ('archived' in patch || 'starred' in patch) {
        await Promise.all([fetchNotes(), refreshCounts()]);
      }
      return note;
    } catch (caught) {
      const current = notes.value.findIndex((item) => item.id === id);
      if (current !== -1) notes.value[current] = previous;
      error.value = caught.message;
      throw caught;
    }
  }

  async function removeNote(id) {
    const previous = notes.value;
    const remaining = notes.value.filter((note) => note.id !== id);
    notes.value = remaining;
    if (selectedId.value === id) selectedId.value = remaining[0]?.id ?? null;

    try {
      await notesApi.remove(id);
      await refreshCounts();
    } catch (caught) {
      notes.value = sortByRecent(previous);
      error.value = caught.message;
      throw caught;
    }
  }

  function reset() {
    notes.value = [];
    counts.value = { all: 0, starred: 0, archived: 0 };
    selectedId.value = null;
    view.value = 'all';
    tagFilter.value = null;
    searchQuery.value = '';
    error.value = '';
  }

  return {
    notes,
    counts,
    selectedId,
    view,
    tagFilter,
    searchQuery,
    isTagSearch,
    tagSearchText,
    loading,
    error,
    selected,
    fetchNotes,
    refreshCounts,
    setView,
    setTagFilter,
    setSearchQuery,
    selectSearchTag,
    select,
    createNote,
    updateNote,
    removeNote,
    reset,
  };
});
