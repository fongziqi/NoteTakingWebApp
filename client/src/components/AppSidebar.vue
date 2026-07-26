<script setup>
import { computed, ref } from 'vue';
import { Sparkles, Plus, LogOut, ChevronDown, ChevronLeft, Hash, X } from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useAuthStore } from '@/stores/auth.js';

defineProps({
  /** Whether the sidebar is expanded. Collapsing is driven by the parent. */
  open: { type: Boolean, default: true },
});

const emit = defineEmits(['create', 'sign-out', 'collapse']);

const notes = useNotesStore();
const tags = useTagsStore();
const auth = useAuthStore();

const tagsExpanded = ref(true);

// No icons here — the canonical nav is text + count only (icons belong to
// NoteList's compact collapsed-mode segment control, which has no room for text).
const items = computed(() => [
  { id: 'all', label: 'All notes', count: notes.counts.all },
  { id: 'starred', label: 'Starred', count: notes.counts.starred },
  { id: 'archived', label: 'Archive', count: notes.counts.archived },
]);

const initial = computed(() => auth.user?.displayName?.[0]?.toUpperCase() ?? '?');

async function onDeleteTag(tag) {
  await tags.removeTag(tag.id);
}
</script>

<template>
  <div
    class="glass shrink-0 overflow-hidden rounded-none border-y-0 border-l-0 transition-[width,opacity] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
    :style="{
      width: open ? 'var(--spacing-sidebar)' : '0px',
      opacity: open ? 1 : 0,
      '--glow': 'rgba(5, 150, 105, 0.35)',
      '--glow-soft': 'rgba(5, 150, 105, 0.08)',
    }"
  >
    <!--
      Outer wrapper animates width 0<->190px (the file's own timing, separate
      from the "playful" motion tokens — this is a structural transition, not
      a hover/press effect). The inner content stays a fixed 190px so nothing
      reflows mid-animation; it's simply clipped by the shrinking outer box.

      --glow/--glow-soft above are reverted to their original (pre-2026-07-26)
      values just within this subtree: the app-wide "stronger shadow" bump was
      undone for the left panel specifically, per an explicit request. .glass
      and the active nav item's inset shadow both read these vars, so this
      alone restores the sidebar's original shadow depth without touching the
      list or editor panels, which keep the stronger tokens.
    -->
    <aside class="flex h-full w-[var(--spacing-sidebar)] flex-col">
      <div class="flex items-center gap-3 px-5 pt-6 pb-5">
        <div class="brand-fill flex h-8 w-8 items-center justify-center rounded-xl">
          <Sparkles :size="14" class="text-white" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-base font-bold tracking-tight">Noted?</div>
          <div class="text-muted-foreground text-sm">
            {{ notes.counts.all }} {{ notes.counts.all === 1 ? 'note' : 'notes' }}
          </div>
        </div>
        <button
          type="button"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          class="neu-raised text-muted-foreground hover:text-foreground shrink-0 rounded-xl p-2 transition-colors"
          @click="emit('collapse')"
        >
          <ChevronLeft :size="13" />
        </button>
      </div>

      <div class="px-4 pb-5">
        <button
          type="button"
          class="playful brand-fill flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-base font-bold text-white"
          @click="emit('create')"
        >
          <Plus :size="15" :stroke-width="2.5" />
          New note
        </button>
      </div>

      <nav class="flex flex-col gap-1 px-3">
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-md transition-colors"
          :class="
            notes.view === item.id
              ? 'text-foreground bg-primary/10 font-bold shadow-[inset_2px_2px_5px_var(--glow-soft),inset_-1px_-1px_4px_rgba(255,255,255,0.8)]'
              : 'text-muted-foreground hover:text-foreground font-medium'
          "
          @click="notes.setView(item.id)"
        >
          <span class="flex-1 text-left">{{ item.label }}</span>
          <span
            class="rounded-lg px-1.5 py-0.5 text-sm font-semibold"
            :class="notes.view === item.id ? 'bg-primary/15 text-primary' : 'text-muted-foreground'"
          >
            {{ item.count }}
          </span>
        </button>
      </nav>

      <div v-if="tags.tags.length > 0" class="mt-5 min-h-0 flex-1 overflow-y-auto px-3">
        <button
          type="button"
          class="text-muted-foreground hover:text-foreground flex w-full items-center gap-1.5 px-3 py-2 text-xs font-extrabold tracking-widest uppercase transition-colors"
          @click="tagsExpanded = !tagsExpanded"
        >
          <ChevronDown
            :size="11"
            class="transition-transform"
            :class="tagsExpanded ? '' : '-rotate-90'"
          />
          Tags
        </button>

        <ul v-if="tagsExpanded" class="flex flex-col gap-0.5">
          <!--
            The rounded highlight lives on this row container, not the inner
            tag button — the delete × is a sibling inside the same box, so it
            sits within the highlight on hover rather than floating outside it.
          -->
          <li
            v-for="tag in tags.tags"
            :key="tag.id"
            class="group flex items-center rounded-xl transition-colors"
            :class="notes.tagFilter === tag.name ? 'bg-primary/10' : 'hover:bg-black/[0.04]'"
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 items-center gap-2 rounded-xl py-2 pr-1 pl-3 text-base transition-colors"
              :class="
                notes.tagFilter === tag.name
                  ? 'text-primary font-semibold'
                  : 'text-muted-foreground hover:text-foreground font-normal'
              "
              @click="notes.setTagFilter(tag.name)"
            >
              <Hash :size="11" class="shrink-0" />
              <span class="flex-1 truncate text-left">{{ tag.name }}</span>
            </button>
            <!-- Same slot, swapped on hover: the count fades out as the delete
                 × fades in, rather than the × adding extra width beside it. -->
            <span class="relative mr-1 flex h-5 w-5 shrink-0 items-center justify-center">
              <span
                class="text-muted-foreground pointer-events-none absolute text-sm transition-opacity group-hover:opacity-0"
              >
                {{ tag.noteCount }}
              </span>
              <button
                type="button"
                :aria-label="`Delete tag ${tag.name}`"
                title="Delete tag"
                class="text-muted-foreground hover:text-destructive absolute rounded-lg opacity-0 transition-opacity group-hover:opacity-100"
                @click="onDeleteTag(tag)"
              >
                <X :size="11" />
              </button>
            </span>
          </li>
        </ul>
      </div>

      <div class="mt-auto px-4 pt-4 pb-6">
        <div class="bg-border h-px w-full" />
        <div class="mt-4 flex items-center gap-2">
          <div
            class="brand-fill flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
          >
            {{ initial }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="truncate text-sm font-semibold">{{ auth.user?.displayName }}</div>
          </div>
          <button
            type="button"
            title="Sign out"
            class="text-muted-foreground hover:text-foreground rounded-lg p-1.5 transition-colors"
            @click="emit('sign-out')"
          >
            <LogOut :size="14" />
          </button>
        </div>
      </div>
    </aside>
  </div>
</template>
