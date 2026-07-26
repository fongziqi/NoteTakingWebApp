<script setup>
import { ref, computed, watch } from 'vue';
import {
  BookOpen,
  Star,
  Clock,
  LoaderCircle,
  X,
  Search,
  Hash,
  ChevronRight,
  AlignLeft,
  Archive,
  Plus,
} from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useDebounceFn } from '@/composables/useDebounce.js';
import { formatRelative } from '@/lib/formatDate.js';

const props = defineProps({
  /** Whether the sidebar is currently expanded; drives the alternate collapsed header. */
  sidebarOpen: { type: Boolean, default: true },
});

const emit = defineEmits(['expand-sidebar', 'create']);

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

/**
 * Typing "#" turns the box into a live tag filter. Computed from the local,
 * un-debounced input so the suggestion dropdown feels instant even though the
 * actual note-list refetch is debounced — the store derives q vs tagQuery
 * from whatever text ends up committed, so no manual routing is needed here.
 */
const isTagQuery = computed(() => queryInput.value.startsWith('#'));
const tagSuggestions = computed(() => {
  if (!isTagQuery.value) return [];
  const partial = queryInput.value.slice(1).trim().toLowerCase();
  return tags.names.filter((name) => name.includes(partial)).slice(0, 6);
});

const debouncedSearch = useDebounceFn((value) => notes.setSearchQuery(value), 250);

function onInput() {
  debouncedSearch(queryInput.value);
}

async function selectTagSuggestion(name) {
  queryInput.value = '';
  debouncedSearch.cancel();
  await notes.selectSearchTag(name);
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

/**
 * Collapsed-sidebar mode swaps the text nav for a 3-icon segmented control,
 * with a sliding highlight behind the active view.
 */
const segments = [
  { id: 'all', label: 'All notes', icon: AlignLeft },
  { id: 'starred', label: 'Starred', icon: Star },
  { id: 'archived', label: 'Archive', icon: Archive },
];
const segmentIndex = computed(() => segments.findIndex((s) => s.id === notes.view));
const segmentHighlightStyle = computed(() => ({
  width: 'calc(33.333% - 2.67px)',
  transform: `translateX(calc(${segmentIndex.value * 100}% + ${segmentIndex.value * 2}px))`,
}));

/** The tag-filter chip only appears in collapsed mode — the sidebar's own tag
 * list already highlights the active filter when expanded, so a chip there
 * would be redundant. The search-clear chip is our own addition and stays
 * visible regardless of collapse state. */
const showTagChip = computed(() => !props.sidebarOpen && !!notes.tagFilter);
</script>

<template>
  <section
    class="glass glass-list-edge relative flex w-[var(--spacing-list)] shrink-0 flex-col rounded-none border-y-0 border-l-0"
  >
    <!-- Collapsed mode: expand button + view-segment control, its own row. -->
    <div v-if="!sidebarOpen" class="flex items-center gap-2 px-4 pt-5 pb-2">
      <button
        type="button"
        title="Expand sidebar"
        aria-label="Expand sidebar"
        class="neu-raised text-muted-foreground hover:text-foreground shrink-0 rounded-xl p-2 transition-colors"
        @click="emit('expand-sidebar')"
      >
        <ChevronRight :size="13" />
      </button>
      <div class="neu-raised relative flex flex-1 gap-0.5 rounded-xl p-[3px]">
        <div
          class="bg-primary/[0.14] absolute top-[3px] left-[3px] h-7 rounded-[9px] transition-transform duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]"
          :style="segmentHighlightStyle"
        />
        <button
          v-for="seg in segments"
          :key="seg.id"
          type="button"
          :title="seg.label"
          :aria-label="seg.label"
          class="relative z-10 flex h-7 flex-1 items-center justify-center rounded-[9px] transition-colors"
          :class="notes.view === seg.id ? 'text-primary' : 'text-muted-foreground'"
          @click="notes.setView(seg.id)"
        >
          <component
            :is="seg.icon"
            :size="13"
            :class="seg.id === 'starred' && notes.view === 'starred' ? 'fill-current' : ''"
          />
        </button>
      </div>
    </div>

    <!-- Search box: shares the header row when expanded, its own row when collapsed. -->
    <div :class="sidebarOpen ? 'px-4 pt-5 pb-3' : 'px-4 pb-2'">
      <div class="neu relative flex items-center gap-2 rounded-[14px] px-[13px] py-[9px]">
        <Search :size="13" class="text-muted-foreground shrink-0" />
        <input
          v-model="queryInput"
          type="text"
          placeholder="Search… (# for tags)"
          aria-label="Search notes"
          class="placeholder:text-muted-foreground/60 text-foreground w-full bg-transparent text-base outline-none"
          @input="onInput"
          @focus="focused = true"
          @blur="focused = false"
          @keydown.enter="debouncedSearch.flush()"
        />

        <ul
          v-if="focused && isTagQuery && tagSuggestions.length > 0"
          class="dialog-surface absolute top-full left-0 z-30 mt-1.5 min-w-40 overflow-hidden rounded-[14px] p-1.5"
        >
          <li v-for="name in tagSuggestions" :key="name">
            <button
              type="button"
              class="hover:bg-foreground/5 hover:text-foreground flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-base text-[#57534e] transition-colors"
              @mousedown.prevent="selectTagSuggestion(name)"
            >
              <Hash :size="10" />
              {{ name }}
            </button>
          </li>
        </ul>
        <p
          v-if="focused && isTagQuery && tagSuggestions.length === 0"
          class="dialog-surface absolute top-full left-0 z-30 mt-1.5 min-w-40 rounded-[14px] px-2 py-1.5 text-base"
        >
          No matching tags
        </p>
      </div>
    </div>

    <header class="flex items-center gap-1.5 px-5 pb-3">
      <div class="brand-fill h-1.5 w-1.5 rounded-full" />
      <span class="text-muted-foreground text-sm">
        {{ notes.notes.length }} {{ notes.notes.length === 1 ? 'note' : 'notes' }}
      </span>
      <div class="ml-auto flex min-w-0 items-center gap-1.5">
        <button
          v-if="notes.searchQuery"
          type="button"
          class="text-primary bg-primary/10 flex min-w-0 items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold"
          title="Clear search"
          @click="clearSearch"
        >
          <span class="max-w-24 truncate">&quot;{{ notes.searchQuery }}&quot;</span>
          <X :size="10" class="shrink-0" />
        </button>
        <button
          v-if="showTagChip"
          type="button"
          class="text-primary bg-primary/10 flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold"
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
      <p class="text-muted-foreground text-base">{{ listEmptyMessage }}</p>
    </div>

    <ul v-else class="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
      <li v-for="note in notes.notes" :key="note.id">
        <button
          type="button"
          class="relative w-full overflow-hidden rounded-2xl border px-3.5 py-3 text-left transition-all hover:-translate-y-0.5"
          :class="
            notes.selectedId === note.id
              ? 'border-white/85 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(255,255,255,0.7))] shadow-[0_10px_30px_rgba(5,150,105,0.26),0_3px_8px_rgba(5,150,105,0.15)]'
              : 'border-white/50 bg-white/35 shadow-[0_3px_10px_rgba(5,150,105,0.09)] hover:bg-white/45'
          "
          @click="notes.select(note.id)"
        >
          <span
            v-if="notes.selectedId === note.id"
            class="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full"
            :style="{ background: `linear-gradient(180deg, ${note.colorFrom}, ${note.colorTo})` }"
          />
          <div class="flex items-start justify-between gap-1.5 pl-1.5">
            <span class="truncate text-base font-semibold">{{ note.title || 'Untitled' }}</span>
            <Star
              v-if="note.starred && notes.view !== 'archived'"
              :size="11"
              class="mt-0.5 shrink-0 fill-amber-400 text-amber-400"
            />
          </div>
          <p class="text-muted-foreground mt-[3px] truncate pl-1.5 text-sm leading-normal">
            {{ preview(note.body) }}
          </p>
          <div class="mt-[9px] flex items-center gap-1.5 pl-1.5">
            <Clock :size="9" class="text-foreground/35 shrink-0" />
            <span class="text-foreground/45 text-xs">
              {{ formatRelative(note.updatedAt) }}
            </span>
            <span class="ml-auto flex min-w-0 gap-1">
              <span
                v-for="name in (note.tags ?? []).slice(0, 2)"
                :key="name"
                class="max-w-20 truncate rounded-lg px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap"
                :style="{
                  background: `${note.colorFrom}18`,
                  color: note.colorFrom,
                  border: `1px solid ${note.colorFrom}30`,
                }"
              >
                #{{ name }}
              </span>
            </span>
          </div>
        </button>
      </li>
    </ul>

    <button
      v-if="!sidebarOpen"
      type="button"
      title="New note"
      aria-label="New note"
      class="playful brand-fill absolute right-4 bottom-4 z-10 flex h-[38px] w-[38px] items-center justify-center rounded-[16px] text-white shadow-[5px_8px_20px_rgba(5,150,105,0.38)]"
      @click="emit('create')"
    >
      <Plus :size="14" :stroke-width="2.5" />
    </button>
  </section>
</template>
