import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';

vi.mock('@/api/notes.js', () => ({
  notesApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

const { notesApi } = await import('@/api/notes.js');
const { useNotesStore } = await import('@/stores/notes.js');
const { default: NoteEditor } = await import('@/components/NoteEditor.vue');

const makeNote = (overrides = {}) => ({
  id: 1,
  title: 'On attention',
  body: 'Writing is thinking.',
  colorFrom: '#8b5cf6',
  colorTo: '#d946ef',
  starred: false,
  archived: false,
  tags: [],
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  ...overrides,
});

const listOf = (data) => ({ data, meta: { total: data.length, limit: 50, offset: 0 } });

let store;

beforeEach(async () => {
  vi.useFakeTimers();
  setActivePinia(createPinia());
  vi.clearAllMocks();
  notesApi.list.mockResolvedValue(listOf([makeNote()]));
  notesApi.update.mockImplementation((id, patch) => ({ note: makeNote({ id, ...patch }) }));
  store = useNotesStore();
  await store.fetchNotes();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('NoteEditor', () => {
  it('shows an empty state when no note is selected', () => {
    store.select(null);
    const wrapper = mount(NoteEditor);

    expect(wrapper.text()).toContain('Select a note');
  });

  it('emits create from the empty-state button', async () => {
    store.select(null);
    const wrapper = mount(NoteEditor);

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('create')).toHaveLength(1);
  });

  it('loads the selected note into the fields', () => {
    const wrapper = mount(NoteEditor);

    expect(wrapper.get('input[aria-label="Note title"]').element.value).toBe('On attention');
    expect(wrapper.get('textarea').element.value).toBe('Writing is thinking.');
  });

  it('debounces typing into a single save', async () => {
    const wrapper = mount(NoteEditor);
    const title = wrapper.get('input[aria-label="Note title"]');

    await title.setValue('A');
    await title.setValue('An');
    await title.setValue('An e');
    expect(notesApi.update).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(notesApi.update).toHaveBeenCalledTimes(1);
    expect(notesApi.update).toHaveBeenCalledWith(1, {
      title: 'An e',
      body: 'Writing is thinking.',
    });
  });

  it('reports saving then saved', async () => {
    const wrapper = mount(NoteEditor);

    await wrapper.get('input[aria-label="Note title"]').setValue('Edited');
    expect(wrapper.text()).toContain('Saving…');

    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(wrapper.text()).toContain('Saved');
  });

  it('surfaces a failed save rather than pretending it worked', async () => {
    notesApi.update.mockRejectedValue(new Error('Offline'));
    const wrapper = mount(NoteEditor);

    await wrapper.get('input[aria-label="Note title"]').setValue('Edited');
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(wrapper.text()).toContain('Save failed');
  });

  it('flushes a pending edit before switching notes, so nothing is lost', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    await store.fetchNotes();
    const wrapper = mount(NoteEditor);

    await wrapper.get('input[aria-label="Note title"]').setValue('Half-typed');
    // Switch away before the debounce would have fired.
    store.select(2);
    await flushPromises();

    expect(notesApi.update).toHaveBeenCalledWith(1, expect.objectContaining({ title: 'Half-typed' }));
  });

  it('toggles starred from the toolbar', async () => {
    const wrapper = mount(NoteEditor);

    await wrapper.get('button[title="Star"]').trigger('click');
    await flushPromises();

    expect(notesApi.update).toHaveBeenCalledWith(1, { starred: true });
  });

  it('hides the star button for an archived note', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ archived: true })]));
    await store.fetchNotes();
    const wrapper = mount(NoteEditor);

    expect(wrapper.find('button[title="Star"]').exists()).toBe(false);
    expect(wrapper.find('button[title="Unstar"]').exists()).toBe(false);
  });

  it('asks for confirmation before deleting, rather than deleting immediately', async () => {
    notesApi.remove.mockResolvedValue(null);
    const wrapper = mount(NoteEditor);

    await wrapper.get('button[title="Delete"]').trigger('click');

    expect(notesApi.remove).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Delete note?');
    expect(wrapper.text()).toContain('On attention');
  });

  it('deletes the note once the confirmation dialog is confirmed', async () => {
    notesApi.remove.mockResolvedValue(null);
    const wrapper = mount(NoteEditor);
    await wrapper.get('button[title="Delete"]').trigger('click');

    await wrapper.findAll('button').find((b) => b.text() === 'Delete').trigger('click');
    await flushPromises();

    expect(notesApi.remove).toHaveBeenCalledWith(1);
  });

  it('cancels without deleting when Cancel is clicked', async () => {
    const wrapper = mount(NoteEditor);
    await wrapper.get('button[title="Delete"]').trigger('click');

    await wrapper.findAll('button').find((b) => b.text() === 'Cancel').trigger('click');

    expect(notesApi.remove).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain('Delete note?');
  });

  it('cancels without deleting when the overlay is clicked', async () => {
    const wrapper = mount(NoteEditor);
    await wrapper.get('button[title="Delete"]').trigger('click');

    await wrapper.get('.fixed.inset-0').trigger('click');

    expect(notesApi.remove).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain('Delete note?');
  });

  it('counts words from the body', () => {
    const wrapper = mount(NoteEditor);

    expect(wrapper.text()).toContain('3 words');
  });
});

describe('NoteEditor — color picker', () => {
  it('is closed by default', () => {
    const wrapper = mount(NoteEditor);

    expect(wrapper.findAll('button[title="Choose this color"]')).toHaveLength(0);
  });

  it('opens to show all 5 preset swatches', async () => {
    const wrapper = mount(NoteEditor);

    await wrapper.get('button[title="Change note color"]').trigger('click');

    expect(wrapper.findAll('button[title="Choose this color"]')).toHaveLength(5);
  });

  it('patches colorFrom/colorTo when a swatch is chosen', async () => {
    const wrapper = mount(NoteEditor);
    await wrapper.get('button[title="Change note color"]').trigger('click');

    await wrapper.findAll('button[title="Choose this color"]')[1].trigger('click');
    await flushPromises();

    expect(notesApi.update).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ colorFrom: expect.any(String), colorTo: expect.any(String) }),
    );
  });

  it('closes the popover after choosing a swatch', async () => {
    const wrapper = mount(NoteEditor);
    await wrapper.get('button[title="Change note color"]').trigger('click');

    await wrapper.findAll('button[title="Choose this color"]')[0].trigger('click');
    await flushPromises();

    expect(wrapper.findAll('button[title="Choose this color"]')).toHaveLength(0);
  });

  it('closes when clicking outside the picker', async () => {
    const wrapper = mount(NoteEditor, { attachTo: document.body });
    await wrapper.get('button[title="Change note color"]').trigger('click');
    expect(wrapper.findAll('button[title="Choose this color"]')).toHaveLength(5);

    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await wrapper.vm.$nextTick();

    expect(wrapper.findAll('button[title="Choose this color"]')).toHaveLength(0);
    wrapper.unmount();
  });

  it('closes the picker when switching to a different note', async () => {
    notesApi.list.mockResolvedValue(listOf([makeNote({ id: 1 }), makeNote({ id: 2 })]));
    await store.fetchNotes();
    const wrapper = mount(NoteEditor);
    await wrapper.get('button[title="Change note color"]').trigger('click');

    store.select(2);
    await flushPromises();

    expect(wrapper.findAll('button[title="Choose this color"]')).toHaveLength(0);
  });
});
