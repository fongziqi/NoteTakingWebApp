<script setup>
import { ref, computed, watch, nextTick } from 'vue';
import { Star, Archive, ArchiveRestore, Trash2, FileText, Check, LoaderCircle } from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useDebounceFn } from '@/composables/useDebounce.js';
import { formatFull, countWords } from '@/lib/formatDate.js';
import TagPicker from '@/components/TagPicker.vue';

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

async function remove() {
  save.cancel();
  await notes.removeNote(note.value.id);
}
</script>

<template>
  <!-- min-w-0: without it a flex item's automatic minimum size lets the toolbar
       push this pane wider than its share, overflowing the viewport. -->
  <main class="relative flex min-w-0 flex-1 flex-col overflow-hidden">
    <div v-if="!note" class="flex flex-1 flex-col items-center justify-center gap-5">
      <div class="neu flex h-20 w-20 items-center justify-center rounded-3xl">
        <FileText :size="28" class="text-muted-foreground/60" :stroke-width="1.5" />
      </div>
      <p class="text-muted-foreground text-sm">Select a note, or create one to start writing.</p>
    </div>

    <template v-else>
      <header class="glass flex shrink-0 items-center justify-between gap-4 rounded-none border-x-0 border-t-0 px-8 py-4">
        <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span
            class="h-3 w-3 rounded-full"
            :style="{ background: `linear-gradient(135deg, ${note.colorFrom}, ${note.colorTo})` }"
          />
          <span class="text-muted-foreground text-xs">{{ formatFull(note.updatedAt) }}</span>
          <span class="text-muted-foreground/50 text-xs">·</span>
          <span class="text-muted-foreground text-xs">{{ wordCount }} words</span>
          <span
            v-if="saveState === 'saving' || saveState === 'pending'"
            class="text-muted-foreground flex items-center gap-1 text-xs"
          >
            <LoaderCircle :size="11" class="animate-spin" /> Saving…
          </span>
          <span v-else-if="saveState === 'saved'" class="text-primary flex items-center gap-1 text-xs">
            <Check :size="11" /> Saved
          </span>
          <span v-else-if="saveState === 'error'" class="text-destructive text-xs">
            Save failed
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <button
            type="button"
            :title="note.starred ? 'Unstar' : 'Star'"
            class="neu rounded-xl p-2.5 transition-colors"
            :class="note.starred ? 'text-amber-500' : 'text-muted-foreground hover:text-foreground'"
            @click="toggle('starred')"
          >
            <Star :size="14" :class="note.starred ? 'fill-current' : ''" />
          </button>
          <button
            type="button"
            :title="note.archived ? 'Unarchive' : 'Archive'"
            class="neu text-muted-foreground hover:text-foreground rounded-xl p-2.5 transition-colors"
            @click="toggle('archived')"
          >
            <component :is="note.archived ? ArchiveRestore : Archive" :size="14" />
          </button>
          <button
            type="button"
            title="Delete"
            class="neu text-muted-foreground hover:text-destructive rounded-xl p-2.5 transition-colors"
            @click="remove"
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
            class="placeholder:text-muted-foreground/30 mb-6 w-full bg-transparent text-3xl font-bold tracking-tight outline-none"
            @input="onInput"
          />

          <div class="neu rounded-[var(--radius-glass)] p-5">
            <textarea
              ref="bodyEl"
              v-model="body"
              placeholder="Start writing your thoughts…"
              aria-label="Note body"
              class="placeholder:text-muted-foreground/35 min-h-56 w-full resize-none bg-transparent text-base leading-7 outline-none"
              @input="onInput(); autosize()"
            />
          </div>

          <div class="mt-6">
            <TagPicker
              :model-value="note.tags"
              :suggestions="tags.names"
              :accent-from="note.colorFrom"
              :accent-to="note.colorTo"
              @update:model-value="onTagsChange"
            />
          </div>

          <p class="text-muted-foreground/60 mt-8 text-xs">
            Created {{ formatFull(note.createdAt) }} · {{ body.length }} characters
          </p>
        </div>
      </div>
    </template>
  </main>
</template>
