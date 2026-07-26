<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppSidebar from '@/components/AppSidebar.vue';
import NoteList from '@/components/NoteList.vue';
import NoteEditor from '@/components/NoteEditor.vue';
import { useNotesStore } from '@/stores/notes.js';
import { useTagsStore } from '@/stores/tags.js';
import { useAuthStore } from '@/stores/auth.js';

const notes = useNotesStore();
const tags = useTagsStore();
const auth = useAuthStore();
const router = useRouter();

/**
 * Lifted here rather than in a store: it's ephemeral view state shared by two
 * sibling components (the sidebar owns the collapse button when open; the
 * note list owns the expand button and the alternate collapsed-mode header).
 */
const sidebarOpen = ref(true);

async function onSignOut() {
  await auth.logout();
  notes.reset();
  tags.reset();
  await router.replace({ name: 'login' });
}

async function onCreate() {
  await notes.createNote();
  await tags.fetchTags();
}

onMounted(async () => {
  await Promise.all([notes.fetchNotes(), notes.refreshCounts(), tags.fetchTags()]);
});
</script>

<template>
  <div class="flex h-screen overflow-hidden">
    <AppSidebar
      :open="sidebarOpen"
      @create="onCreate"
      @sign-out="onSignOut"
      @collapse="sidebarOpen = false"
    />
    <NoteList
      :sidebar-open="sidebarOpen"
      @expand-sidebar="sidebarOpen = true"
      @create="onCreate"
    />
    <NoteEditor @create="onCreate" />
  </div>
</template>
