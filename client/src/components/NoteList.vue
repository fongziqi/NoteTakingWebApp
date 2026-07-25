<script setup>
import { ref, computed, watch } from 'vue';
import { BookOpen, Star, Clock, LoaderCircle, X, Search, Hash } from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useDebounceFn } from '@/composables/useDebounce.js';
import { formatRelative } from '@/lib/formatDate.js';

const notes = useNotesStore();
const tags = useTagsStore();

const queryInput = ref(notes.searchQuery);
const focused = ref(false);

// The store's query can change from elsewhere (view switch, the clear chip);
// keep the visible box in sync when that happens.
watch(
  () => notes.searchQuery,
  (value) => {
    if (value !== queryInput.value) queryInput.value = value;
  },
);

/** Typing "#" turns the box into a tag picker rather than a text search. */
const isTagQuery = computed(() => queryInput.value.startsWith('#'));
const tagSuggestions = computed(() => {
  if (!isTagQuery.value) return [];
  const partial = queryInput.value.slice(1).trim().toLowerCase();
  return tags.names.filter((name) => name.includes(partial)).slice(0, 6);
});

const debouncedSearch = useDebounceFn((value) => notes.setSearchQuery(value), 250);

function onInput() {
  if (isTagQuery.value) {
    debouncedSearch.cancel();
    // Drop any text search left over from before "#" was typed, so it doesn't
    // silently narrow the tag results.
    if (notes.searchQuery !== '') notes.setSearchQuery('');
    return;
  }
  debouncedSearch(queryInput.value);
}

async function selectTagSuggestion(name) {
  queryInput.value = '';
  debouncedSearch.cancel();
  await notes.setTagFilter(name);
}

async function clearSearch() {
  queryInput.value = '';
  debouncedSearch.cancel();
  await notes.setSearchQuery('');
}

const preview = (body) => (body.trim() ? body : 'No content yet');

const emptyMessage = {
  all: 'No notes yet — create your first one.',
  starred: 'Nothing starred yet.',
  archived: 'Nothing archived.',
};

const listEmptyMessage = computed(() => {
  if (notes.searchQuery) return `No notes match "${notes.searchQuery}".`;
  if (notes.tagFilter) return `No notes tagged #${notes.tagFilter}.`;
  return emptyMessage[notes.view];
});
</script>

<template>
  <section
    class="glass flex w-[var(--spacing-list)] shrink-0 flex-col rounded-none border-y-0 border-l-0"
  >
    <div class="px-4 pt-5 pb-3">
      <div class="neu relative flex items-center gap-2 rounded-xl px-3 py-2">
        <Search :size="13" class="text-muted-foreground shrink-0" />
        <input
          v-model="queryInput"
          type="text"
          placeholder="Search…"
          aria-label="Search notes"
          class="placeholder:text-muted-foreground/60 text-foreground w-full bg-transparent text-sm outline-none"
          @input="onInput"
          @focus="focused = true"
          @blur="focused = false"
          @keydown.enter="!isTagQuery && debouncedSearch.flush()"
        />

        <ul
          v-if="focused && isTagQuery && tagSuggestions.length > 0"
          class="glass absolute top-full left-0 z-30 mt-2 min-w-40 overflow-hidden rounded-2xl py-2"
        >
          <li v-for="name in tagSuggestions" :key="name">
            <button
              type="button"
              class="text-muted-foreground hover:text-foreground hover:bg-primary/5 flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs transition-colors"
              @mousedown.prevent="selectTagSuggestion(name)"
            >
              <Hash :size="10" />
              {{ name }}
            </button>
          </li>
        </ul>
      </div>
    </div>

    <header class="flex items-center gap-1.5 px-5 pb-3">
      <div class="brand-fill h-1.5 w-1.5 rounded-full" />
      <span class="text-muted-foreground text-xs">
        {{ notes.notes.length }} {{ notes.notes.length === 1 ? 'note' : 'notes' }}
      </span>
      <div class="ml-auto flex min-w-0 items-center gap-1.5">
        <button
          v-if="notes.searchQuery"
          type="button"
          class="text-primary bg-primary/10 flex min-w-0 items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium"
          title="Clear search"
          @click="clearSearch"
        >
          <span class="max-w-24 truncate">&quot;{{ notes.searchQuery }}&quot;</span>
          <X :size="10" class="shrink-0" />
        </button>
        <button
          v-if="notes.tagFilter"
          type="button"
          class="text-primary bg-primary/10 flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium"
          :title="`Clear #${notes.tagFilter} filter`"
          @click="notes.setTagFilter(notes.tagFilter)"
        >
          #{{ notes.tagFilter }}
          <X :size="10" />
        </button>
      </div>
    </header>

    <div v-if="notes.loading" class="text-muted-foreground flex justify-center py-10">
      <LoaderCircle :size="20" class="animate-spin" />
    </div>

    <p v-else-if="notes.error" class="text-destructive px-5 py-10 text-center text-sm">
      {{ notes.error }}
    </p>

    <div v-else-if="notes.notes.length === 0" class="px-5 py-16 text-center">
      <BookOpen :size="28" class="text-muted-foreground/40 mx-auto mb-3" :stroke-width="1.5" />
      <p class="text-muted-foreground text-sm">{{ listEmptyMessage }}</p>
    </div>

    <ul v-else class="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
      <li v-for="note in notes.notes" :key="note.id">
        <button
          type="button"
          class="relative w-full overflow-hidden rounded-2xl px-3.5 py-3 text-left transition-all"
          :class="
            notes.selectedId === note.id
              ? 'bg-white/85 shadow-md ring-1 ring-white/80'
              : 'bg-white/35 hover:bg-white/55'
          "
          @click="notes.select(note.id)"
        >
          <span
            v-if="notes.selectedId === note.id"
            class="absolute top-0 bottom-0 left-0 w-1"
            :style="{ background: `linear-gradient(180deg, ${note.colorFrom}, ${note.colorTo})` }"
          />
          <div class="mb-1 flex items-start justify-between gap-2 pl-1">
            <span class="truncate text-sm font-semibold">{{ note.title || 'Untitled' }}</span>
            <Star
              v-if="note.starred"
              :size="11"
              class="mt-0.5 shrink-0 fill-amber-400 text-amber-400"
            />
          </div>
          <p class="text-muted-foreground mb-2.5 line-clamp-2 pl-1 text-xs leading-relaxed">
            {{ preview(note.body) }}
          </p>
          <div class="flex items-center gap-2 pl-1">
            <Clock :size="10" class="text-muted-foreground/50" />
            <span class="text-muted-foreground/70 text-xs">
              {{ formatRelative(note.updatedAt) }}
            </span>
            <span class="ml-auto flex min-w-0 gap-1">
              <span
                v-for="name in (note.tags ?? []).slice(0, 2)"
                :key="name"
                class="max-w-20 truncate rounded-lg px-1.5 py-0.5 text-xs font-medium whitespace-nowrap"
                :style="{
                  background: `${note.colorFrom}1f`,
                  color: note.colorFrom,
                  border: `1px solid ${note.colorFrom}33`,
                }"
              >
                #{{ name }}
              </span>
            </span>
          </div>
        </button>
      </li>
    </ul>
  </section>
</template>
