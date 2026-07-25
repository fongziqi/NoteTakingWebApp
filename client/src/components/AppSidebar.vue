<script setup>
import { computed, ref } from 'vue';
import { Sparkles, Plus, AlignLeft, Star, Archive, LogOut, ChevronDown, Hash } from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useAuthStore } from '@/stores/auth.js';

const notes = useNotesStore();
const tags = useTagsStore();
const auth = useAuthStore();

const tagsExpanded = ref(true);

defineEmits(['create', 'sign-out']);

const items = computed(() => [
  { id: 'all', label: 'All notes', icon: AlignLeft, count: notes.counts.all },
  { id: 'starred', label: 'Starred', icon: Star, count: notes.counts.starred },
  { id: 'archived', label: 'Archive', icon: Archive, count: notes.counts.archived },
]);

const initial = computed(() => auth.user?.displayName?.[0]?.toUpperCase() ?? '?');
</script>

<template>
  <aside
    class="glass flex w-[var(--spacing-sidebar)] shrink-0 flex-col rounded-none border-y-0 border-l-0"
  >
    <div class="flex items-center gap-3 px-5 pt-6 pb-5">
      <div class="brand-fill flex h-8 w-8 items-center justify-center rounded-xl">
        <Sparkles :size="14" class="text-white" />
      </div>
      <div>
        <div class="text-sm font-semibold tracking-tight">Noted?</div>
        <div class="text-muted-foreground text-xs">
          {{ notes.counts.all }} {{ notes.counts.all === 1 ? 'note' : 'notes' }}
        </div>
      </div>
    </div>

    <div class="px-4 pb-5">
      <button
        type="button"
        class="brand-fill flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-white"
        @click="$emit('create')"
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
        class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors"
        :class="
          notes.view === item.id
            ? 'text-foreground bg-primary/10 border-primary/15 border font-semibold'
            : 'text-muted-foreground hover:text-foreground border border-transparent'
        "
        @click="notes.setView(item.id)"
      >
        <component :is="item.icon" :size="15" />
        <span class="flex-1 text-left">{{ item.label }}</span>
        <span
          class="rounded-lg px-1.5 py-0.5 text-xs font-medium"
          :class="notes.view === item.id ? 'bg-primary/15 text-primary' : 'text-muted-foreground'"
        >
          {{ item.count }}
        </span>
      </button>
    </nav>

    <div v-if="tags.tags.length > 0" class="mt-5 min-h-0 flex-1 overflow-y-auto px-3">
      <button
        type="button"
        class="text-muted-foreground hover:text-foreground flex w-full items-center gap-1.5 px-3 py-2 text-xs font-bold tracking-widest uppercase transition-colors"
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
        <li v-for="tag in tags.tags" :key="tag.id">
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors"
            :class="
              notes.tagFilter === tag.name
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="notes.setTagFilter(tag.name)"
          >
            <Hash :size="11" />
            <span class="flex-1 truncate text-left">{{ tag.name }}</span>
            <span class="text-muted-foreground text-xs">{{ tag.noteCount }}</span>
          </button>
        </li>
      </ul>
    </div>

    <div class="mt-auto px-4 pt-4 pb-6">
      <div class="bg-border h-px w-full" />
      <div class="mt-4 flex items-center gap-2">
        <div
          class="brand-fill flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
        >
          {{ initial }}
        </div>
        <div class="min-w-0 flex-1">
          <div class="truncate text-xs font-medium">{{ auth.user?.displayName }}</div>
        </div>
        <button
          type="button"
          title="Sign out"
          class="text-muted-foreground hover:text-foreground rounded-lg p-1.5 transition-colors"
          @click="$emit('sign-out')"
        >
          <LogOut :size="14" />
        </button>
      </div>
    </div>
  </aside>
</template>
