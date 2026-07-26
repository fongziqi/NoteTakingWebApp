<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { Star, Archive, ArchiveRestore, Trash2, FileText, Check, LoaderCircle } from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useDebounceFn } from '@/composables/useDebounce.js';
import { formatFull, countWords } from '@/lib/formatDate.js';
import { NOTE_GRADIENTS } from '@/lib/noteGradients.js';
import TagPicker from '@/components/TagPicker.vue';

const emit = defineEmits(['create']);

const notes = useNotesStore();
const tags = useTagsStore();

const note = computed(() => notes.selected);

// Seeded synchronously so the fields are populated on first render; an async
// immediate watcher would land a tick later and clobber whatever was typed.
const title = ref(notes.selected?.title ?? '');
const body = ref(notes.selected?.body ?? '');
const bodyEl = ref(null);
const saveState = ref('idle');
const wordCount = computed(() => countWords(body.value));

/** Grows the textarea to fit its content rather than scrolling internally. */
async function autosize() {
  await nextTick();
  const el = bodyEl.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

const save = useDebounceFn(async (id, patch) => {
  saveState.value = 'saving';
  try {
    await notes.updateNote(id, patch);
    saveState.value = 'saved';
  } catch {
    saveState.value = 'error';
  }
}, 400);

function onInput() {
  if (!note.value) return;
  saveState.value = 'pending';
  save(note.value.id, { title: title.value, body: body.value });
}

// Switching notes must not strand an unsaved edit on the previous one.
watch(
  () => notes.selectedId,
  async () => {
    await save.flush();
    title.value = note.value?.title ?? '';
    body.value = note.value?.body ?? '';
    saveState.value = 'idle';
    colorPickerOpen.value = false;
    confirmingDelete.value = false;
    await autosize();
  },
);

autosize();

async function toggle(field) {
  await save.flush();
  await notes.updateNote(note.value.id, { [field]: !note.value[field] });
}

/** Tag edits save at once — there is no keystroke stream to debounce. */
async function onTagsChange(next) {
  await save.flush();
  await notes.updateNote(note.value.id, { tags: next });
  await tags.fetchTags();
}

/* ── Delete confirmation ── */
const confirmingDelete = ref(false);

function askDelete() {
  confirmingDelete.value = true;
}
function cancelDelete() {
  confirmingDelete.value = false;
}
async function confirmDelete() {
  save.cancel();
  await notes.removeNote(note.value.id);
  confirmingDelete.value = false;
}

/* ── Color picker ── */
const colorPickerOpen = ref(false);
const colorPickerRef = ref(null);

function toggleColorPicker() {
  colorPickerOpen.value = !colorPickerOpen.value;
}
async function chooseColor(gradient) {
  colorPickerOpen.value = false;
  await save.flush();
  await notes.updateNote(note.value.id, { colorFrom: gradient.from, colorTo: gradient.to });
}
function onDocumentMousedown(event) {
  if (colorPickerOpen.value && !colorPickerRef.value?.contains(event.target)) {
    colorPickerOpen.value = false;
  }
}
onMounted(() => document.addEventListener('mousedown', onDocumentMousedown));
onUnmounted(() => document.removeEventListener('mousedown', onDocumentMousedown));
</script>

<template>
  <!-- min-w-0: without it a flex item's automatic minimum size lets the toolbar
       push this pane wider than its share, overflowing the viewport. -->
  <main class="relative flex min-w-0 flex-1 flex-col overflow-hidden">
    <div v-if="!note" class="flex flex-1 flex-col items-center justify-center gap-[18px]">
      <div
        class="flex h-[76px] w-[76px] items-center justify-center rounded-[26px] bg-white/70 shadow-[8px_8px_22px_rgba(5,150,105,0.22),-4px_-4px_14px_rgba(255,255,255,0.9)]"
      >
        <FileText :size="26" class="text-foreground/50" :stroke-width="1.5" />
      </div>
      <div class="text-center">
        <p class="text-muted-foreground mb-4 text-base">Select a note or start fresh</p>
        <button type="button" class="playful brand-fill rounded-2xl px-[22px] py-[11px] text-base font-bold text-white" @click="emit('create')">
          Create a note
        </button>
      </div>
    </div>

    <template v-else>
      <header
        class="flex shrink-0 items-center justify-between gap-4 border-b border-white/70 bg-white/45 px-8 py-[18px]"
      >
        <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <div ref="colorPickerRef" class="relative">
            <button
              type="button"
              title="Change note color"
              aria-label="Change note color"
              class="h-[15px] w-[15px] rounded-full transition-transform duration-[120ms] ease-out hover:scale-[1.15]"
              :style="{ background: `linear-gradient(135deg, ${note.colorFrom}, ${note.colorTo})` }"
              @click="toggleColorPicker"
            />
            <div
              v-if="colorPickerOpen"
              class="dialog-surface absolute top-full left-0 z-20 mt-2 flex gap-2 rounded-[14px] p-2"
            >
              <button
                v-for="gradient in NOTE_GRADIENTS"
                :key="gradient.from + gradient.to"
                type="button"
                :aria-label="`Set note color ${gradient.from}`"
                title="Choose this color"
                class="h-[22px] w-[22px] rounded-full transition-transform duration-[120ms] ease-out hover:scale-[1.15]"
                :class="
                  note.colorFrom === gradient.from && note.colorTo === gradient.to
                    ? 'ring-foreground ring-2'
                    : 'ring-1 ring-black/10'
                "
                :style="{ background: `linear-gradient(135deg, ${gradient.from}, ${gradient.to})` }"
                @click="chooseColor(gradient)"
              />
            </div>
          </div>
          <span class="text-muted-foreground text-sm">{{ formatFull(note.updatedAt) }}</span>
          <span class="text-foreground/30 text-sm">·</span>
          <span class="text-muted-foreground text-sm">{{ wordCount }} words</span>
          <span
            v-if="saveState === 'saving' || saveState === 'pending'"
            class="text-muted-foreground flex items-center gap-1 text-sm"
          >
            <LoaderCircle :size="11" class="animate-spin" /> Saving…
          </span>
          <span
            v-else-if="saveState === 'saved'"
            class="text-primary flex items-center gap-1 text-sm"
          >
            <Check :size="11" /> Saved
          </span>
          <span v-else-if="saveState === 'error'" class="text-destructive text-sm">
            Save failed
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <button
            v-if="!note.archived"
            type="button"
            :title="note.starred ? 'Unstar' : 'Star'"
            class="playful neu-raised rounded-xl p-[9px] transition-colors"
            :class="note.starred ? 'text-amber-500' : 'text-muted-foreground hover:text-foreground'"
            @click="toggle('starred')"
          >
            <Star :size="14" :class="note.starred ? 'fill-current' : ''" />
          </button>
          <button
            type="button"
            :title="note.archived ? 'Unarchive' : 'Archive'"
            class="playful neu-raised text-muted-foreground hover:text-foreground rounded-xl p-[9px] transition-colors"
            @click="toggle('archived')"
          >
            <component :is="note.archived ? ArchiveRestore : Archive" :size="14" />
          </button>
          <button
            type="button"
            title="Delete"
            class="playful neu-raised text-muted-foreground hover:bg-[rgba(224,61,61,0.12)] hover:text-destructive rounded-xl p-[9px] transition-colors"
            @click="askDelete"
          >
            <Trash2 :size="14" />
          </button>
        </div>
      </header>

      <div class="flex-1 overflow-y-auto px-8 py-10">
        <div class="mx-auto w-full max-w-[var(--spacing-editor)]">
          <div
            class="mb-8 h-1 w-20 rounded-full"
            :style="{ background: `linear-gradient(90deg, ${note.colorFrom}, ${note.colorTo})` }"
          />

          <input
            v-model="title"
            type="text"
            placeholder="Untitled"
            aria-label="Note title"
            class="text-title placeholder:text-muted-foreground/30 mb-6 w-full bg-transparent font-extrabold tracking-[-0.01em] outline-none"
            @input="onInput"
          />

          <textarea
            ref="bodyEl"
            v-model="body"
            placeholder="Start writing your thoughts…"
            aria-label="Note body"
            class="placeholder:text-muted-foreground/35 text-md mb-[22px] min-h-56 w-full resize-none bg-transparent leading-[1.7] outline-none"
            @input="onInput(); autosize()"
          />

          <div>
            <TagPicker
              :model-value="note.tags"
              :suggestions="tags.names"
              :accent-from="note.colorFrom"
              :accent-to="note.colorTo"
              @update:model-value="onTagsChange"
            />
          </div>

          <p class="text-foreground/35 mt-8 text-sm">
            Created {{ formatFull(note.createdAt) }} · {{ body.length }} characters
          </p>
        </div>
      </div>

      <!-- Delete confirmation: fixed (not absolute) so it covers the whole
           page, not just this editor pane — the sidebar and note list sit
           behind it too. -->
      <div
        v-if="confirmingDelete"
        class="fixed inset-0 z-30 grid place-items-center bg-[rgba(28,26,46,0.35)]"
        @click="cancelDelete"
      >
        <div
          class="dialog-surface w-[340px] rounded-[20px] p-6 shadow-[0_24px_60px_rgba(5,150,105,0.34)]"
          @click.stop
        >
          <div class="mb-2 text-xl font-bold">Delete note?</div>
          <div class="text-muted-foreground text-base">
            This will permanently delete "{{ note.title || 'Untitled' }}". This can't be undone.
          </div>
          <div class="mt-5 flex justify-end gap-2">
            <button
              type="button"
              class="border-primary/15 text-foreground rounded-xl border px-4 py-2 text-md font-semibold"
              @click="cancelDelete"
            >
              Cancel
            </button>
            <button
              type="button"
              class="bg-destructive rounded-xl px-4 py-2 text-base font-bold text-white hover:bg-[#c22f2f]"
              @click="confirmDelete"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </template>
  </main>
</template>
