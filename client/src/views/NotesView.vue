<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import AppSidebar from '@/components/AppSidebar.vue';
import NoteList from '@/components/NoteList.vue';
import NoteEditor from '@/components/NoteEditor.vue';
import { useNotesStore } from '@/stores/notes.js';
import { useAuthStore } from '@/stores/auth.js';

const notes = useNotesStore();
const auth = useAuthStore();
const router = useRouter();

async function onSignOut() {
  await auth.logout();
  notes.reset();
  await router.replace({ name: 'login' });
}

onMounted(async () => {
  await Promise.all([notes.fetchNotes(), notes.refreshCounts()]);
});
</script>

<template>
  <div class="flex h-screen overflow-hidden">
    <AppSidebar @create="notes.createNote()" @sign-out="onSignOut" />
    <NoteList />
    <NoteEditor />
  </div>
</template>
