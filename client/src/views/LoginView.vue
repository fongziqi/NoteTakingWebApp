<script setup>
import { ref, reactive, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Sparkles, LoaderCircle } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth.js';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const mode = ref('login');
const isRegister = computed(() => mode.value === 'register');
const submitting = ref(false);

const form = reactive({ email: '', password: '', displayName: '' });
/** Field-level messages from the server's 422 `details`. */
const fieldErrors = ref({});
const formError = ref('');

function switchMode(next) {
  mode.value = next;
  fieldErrors.value = {};
  formError.value = '';
}

async function onSubmit() {
  submitting.value = true;
  fieldErrors.value = {};
  formError.value = '';

  try {
    if (isRegister.value) {
      await auth.register({ ...form });
    } else {
      await auth.login({ email: form.email, password: form.password });
    }
    await router.replace(route.query.redirect ?? { name: 'home' });
  } catch (error) {
    // The server is the authority: show its field details when it sends them.
    fieldErrors.value = error.details ?? {};
    formError.value = Object.keys(error.details ?? {}).length ? '' : error.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center p-8">
    <section
      v-motion
      :initial="{ opacity: 0, y: 16 }"
      :enter="{ opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 20 } }"
      class="glass w-full max-w-md rounded-[var(--radius-glass)] p-8"
    >
      <header class="flex items-center gap-3">
        <div class="brand-fill flex h-10 w-10 items-center justify-center rounded-xl">
          <Sparkles :size="18" class="text-white" />
        </div>
        <div>
          <h1 class="text-xl font-semibold tracking-tight">Noted?</h1>
          <p class="text-muted-foreground text-sm">
            {{ isRegister ? 'Create your account' : 'Welcome back' }}
          </p>
        </div>
      </header>

      <!-- Mode switch -->
      <div class="neu mt-6 flex gap-1 rounded-xl p-1">
        <button
          v-for="option in ['login', 'register']"
          :key="option"
          type="button"
          class="flex-1 rounded-lg px-3 py-2 text-sm font-medium capitalize transition-colors"
          :class="
            mode === option ? 'brand-fill text-white' : 'text-muted-foreground hover:text-foreground'
          "
          @click="switchMode(option)"
        >
          {{ option === 'login' ? 'Sign in' : 'Sign up' }}
        </button>
      </div>

      <form class="mt-6 flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
        <div v-if="isRegister" class="flex flex-col gap-1.5">
          <label for="displayName" class="text-sm font-medium">Display name</label>
          <input
            id="displayName"
            v-model="form.displayName"
            type="text"
            autocomplete="name"
            class="neu rounded-xl px-3 py-2.5 text-sm outline-none"
          />
          <p v-if="fieldErrors.displayName" class="text-destructive text-xs">
            {{ fieldErrors.displayName }}
          </p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="email" class="text-sm font-medium">Email</label>
          <input
            id="email"
            v-model="form.email"
            type="email"
            autocomplete="email"
            class="neu rounded-xl px-3 py-2.5 text-sm outline-none"
          />
          <p v-if="fieldErrors.email" class="text-destructive text-xs">{{ fieldErrors.email }}</p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="password" class="text-sm font-medium">Password</label>
          <input
            id="password"
            v-model="form.password"
            type="password"
            :autocomplete="isRegister ? 'new-password' : 'current-password'"
            class="neu rounded-xl px-3 py-2.5 text-sm outline-none"
          />
          <p v-if="fieldErrors.password" class="text-destructive text-xs">
            {{ fieldErrors.password }}
          </p>
          <p v-else-if="isRegister" class="text-muted-foreground text-xs">
            At least 8 characters.
          </p>
        </div>

        <p v-if="formError" role="alert" class="text-destructive text-sm">{{ formError }}</p>

        <button
          type="submit"
          :disabled="submitting"
          class="brand-fill mt-2 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          <LoaderCircle v-if="submitting" :size="15" class="animate-spin" />
          {{ isRegister ? 'Create account' : 'Sign in' }}
        </button>
      </form>
    </section>
  </main>
</template>
