<script setup>
import { BookOpen, Star, Clock, LoaderCircle, X } from '@lucide/vue';
import { useNotesStore } from '@/stores/notes.js';
import { formatRelative } from '@/lib/formatDate.js';

const notes = useNotesStore();

const preview = (body) => (body.trim() ? body : 'No content yet');

const emptyMessage = {
  all: 'No notes yet — create your first one.',
  starred: 'Nothing starred yet.',
  archived: 'Nothing archived.',
};
</script>

<template>
  <section
    class="glass flex w-[var(--spacing-list)] shrink-0 flex-col rounded-none border-y-0 border-l-0"
  >
    <header class="flex items-center gap-1.5 px-5 pt-6 pb-3">
      <div class="brand-fill h-1.5 w-1.5 rounded-full" />
      <span class="text-muted-foreground text-xs">
        {{ notes.notes.length }} {{ notes.notes.length === 1 ? 'note' : 'notes' }}
      </span>
      <button
        v-if="notes.tagFilter"
        type="button"
        class="text-primary bg-primary/10 ml-auto flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium"
        :title="`Clear #${notes.tagFilter} filter`"
        @click="notes.setTagFilter(notes.tagFilter)"
      >
        #{{ notes.tagFilter }}
        <X :size="10" />
      </button>
    </header>

    <div v-if="notes.loading" class="text-muted-foreground flex justify-center py-10">
      <LoaderCircle :size="20" class="animate-spin" />
    </div>

    <p v-else-if="notes.error" class="text-destructive px-5 py-10 text-center text-sm">
      {{ notes.error }}
    </p>

    <div v-else-if="notes.notes.length === 0" class="px-5 py-16 text-center">
      <BookOpen :size="28" class="text-muted-foreground/40 mx-auto mb-3" :stroke-width="1.5" />
      <p class="text-muted-foreground text-sm">{{ emptyMessage[notes.view] }}</p>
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
