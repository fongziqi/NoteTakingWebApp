import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { notesApi } from '@/api/notes.js';

const VIEWS = ['all', 'starred', 'archived'];

export const useNotesStore = defineStore('notes', () => {
  const notes = ref([]);
  const counts = ref({ all: 0, starred: 0, archived: 0 });
  const selectedId = ref(null);
  const view = ref('all');
  const loading = ref(false);
  const error = ref('');

  const selected = computed(() => notes.value.find((note) => note.id === selectedId.value) ?? null);

  /** Keeps the list ordered the way the server does: newest edit first. */
  const sortByRecent = (list) => [...list].sort((a, b) => b.updatedAt - a.updatedAt);

  async function fetchNotes() {
    loading.value = true;
    error.value = '';
    try {
      const { data } = await notesApi.list({ view: view.value });
      notes.value = data;

      // Keep a valid selection: the previous note if it survived, else the first.
      if (!data.some((note) => note.id === selectedId.value)) {
        selectedId.value = data[0]?.id ?? null;
      }
    } catch (caught) {
      error.value = caught.message;
      notes.value = [];
      selectedId.value = null;
    } finally {
      loading.value = false;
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
    if (view.value === next) return;
    view.value = next;
    selectedId.value = null;
    await fetchNotes();
  }

  function select(id) {
    selectedId.value = id;
  }

  async function createNote() {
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
    error.value = '';
  }

  return {
    notes,
    counts,
    selectedId,
    view,
    loading,
    error,
    selected,
    fetchNotes,
    refreshCounts,
    setView,
    select,
    createNote,
    updateNote,
    removeNote,
    reset,
  };
});
