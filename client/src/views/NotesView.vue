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

    <!--
      The blob glow layer wraps only the list+editor area, not the sidebar —
      undone for the left panel specifically per an explicit request, so
      AppSidebar keeps its original (blob-free) background while these two
      panels keep it.
    -->
    <div class="relative flex flex-1">
      <!--
        The blobs' own clipping div, separate from the flex wrapper: the
        wrapper itself must stay overflow-visible so the list panel's
        left-edge shadow (glass-list-edge) can bleed onto the sidebar
        instead of being cut off at this container's boundary.
      -->
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden">
        <!--
          The source's mesh background layers three blurred color blobs over
          the base gradient (THEMES.forest.blob1/2/3) — this was previously
          missing entirely. Opacities bumped ~25% above the source's own
          values per an explicit "make the background stronger" request; see
          design/config.md.
        -->
        <div
          class="absolute -top-[120px] -left-[120px] h-[460px] w-[460px] rounded-full blur-[70px]"
          style="background: rgba(52, 211, 153, 0.4)"
        />
        <div
          class="absolute top-[30%] -right-[80px] h-[380px] w-[380px] rounded-full blur-[70px]"
          style="background: rgba(163, 230, 53, 0.33)"
        />
        <div
          class="absolute -bottom-[80px] left-[32%] h-[340px] w-[340px] rounded-full blur-[70px]"
          style="background: rgba(45, 212, 191, 0.28)"
        />
      </div>

      <NoteList
        :sidebar-open="sidebarOpen"
        @expand-sidebar="sidebarOpen = true"
        @create="onCreate"
      />
      <NoteEditor @create="onCreate" />
    </div>
  </div>
</template>
