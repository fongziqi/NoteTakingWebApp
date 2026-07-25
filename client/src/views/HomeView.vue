<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { Sparkles, CircleCheckBig, CircleX, LoaderCircle, LogOut } from '@lucide/vue';
import { http } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';

/**
 * Authenticated landing. Phase 2 replaces this with the notes workspace;
 * for now it proves the session round-trips and the stack is healthy.
 */
const auth = useAuthStore();
const router = useRouter();

const state = ref('loading');
const health = ref(null);
const errorMessage = ref('');
const signingOut = ref(false);

async function checkHealth() {
  state.value = 'loading';
  try {
    health.value = await http.get('/health');
    state.value = 'ok';
  } catch (error) {
    errorMessage.value = error.message;
    state.value = 'error';
  }
}

async function onSignOut() {
  signingOut.value = true;
  try {
    await auth.logout();
    await router.replace({ name: 'login' });
  } finally {
    signingOut.value = false;
  }
}

onMounted(checkHealth);
</script>

<template>
  <main class="flex min-h-screen items-center justify-center p-8">
    <section
      v-motion
      :initial="{ opacity: 0, y: 16 }"
      :enter="{ opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 20 } }"
      class="glass w-full max-w-[var(--spacing-editor)] rounded-[var(--radius-glass)] p-8"
    >
      <header class="flex items-center gap-3">
        <div class="brand-fill flex h-10 w-10 items-center justify-center rounded-xl">
          <Sparkles :size="18" class="text-white" />
        </div>
        <div class="flex-1">
          <h1 class="text-xl font-semibold tracking-tight">Noted?</h1>
          <p class="text-muted-foreground text-sm">
            Signed in as {{ auth.user?.displayName }}
          </p>
        </div>
        <button
          type="button"
          :disabled="signingOut"
          class="neu text-muted-foreground hover:text-foreground flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors disabled:opacity-60"
          @click="onSignOut"
        >
          <LogOut :size="14" />
          Sign out
        </button>
      </header>

      <div class="neu mt-8 rounded-[var(--radius-glass)] p-5">
        <div v-if="state === 'loading'" class="text-muted-foreground flex items-center gap-2">
          <LoaderCircle :size="16" class="animate-spin" />
          <span class="text-sm">Contacting the API…</span>
        </div>

        <div v-else-if="state === 'ok'" class="flex items-start gap-2">
          <CircleCheckBig :size="16" class="text-primary mt-0.5 shrink-0" />
          <div class="text-sm">
            <p class="font-medium">API reachable</p>
            <p class="text-muted-foreground mt-1">
              Database {{ health.database }} · up {{ health.uptime }}s
            </p>
          </div>
        </div>

        <div v-else class="flex items-start gap-2">
          <CircleX :size="16" class="text-destructive mt-0.5 shrink-0" />
          <div class="text-sm">
            <p class="font-medium">API unreachable</p>
            <p class="text-muted-foreground mt-1">{{ errorMessage }}</p>
          </div>
        </div>
      </div>

      <button
        type="button"
        class="brand-fill mt-6 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
        @click="checkHealth"
      >
        Check again
      </button>
    </section>
  </main>
</template>
