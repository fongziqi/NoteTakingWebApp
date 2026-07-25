<script setup>
import { ref, computed } from 'vue';
import { Tag, X, Hash } from '@lucide/vue';

const props = defineProps({
  modelValue: { type: Array, required: true },
  suggestions: { type: Array, default: () => [] },
  accentFrom: { type: String, default: '#2f7d55' },
  accentTo: { type: String, default: '#6ba368' },
});

const emit = defineEmits(['update:modelValue']);

const input = ref('');
const focused = ref(false);

/**
 * Mirrors the server's normalisation so the chip you see is the tag you get.
 * The server remains the authority; this is only for immediate feedback.
 */
const normalise = (value) => value.trim().toLowerCase().replace(/\s+/g, '-');

const matches = computed(() => {
  const query = normalise(input.value);
  if (!query) return [];
  return props.suggestions
    .filter((name) => name.includes(query) && !props.modelValue.includes(name))
    .slice(0, 6);
});

function commit(name) {
  const clean = normalise(name);
  if (clean && !props.modelValue.includes(clean)) {
    emit('update:modelValue', [...props.modelValue, clean]);
  }
  input.value = '';
}

function remove(name) {
  emit(
    'update:modelValue',
    props.modelValue.filter((tag) => tag !== name),
  );
}

function onKeydown(event) {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    commit(input.value);
    return;
  }
  // Backspace on an empty box removes the last chip, as in the design.
  if (event.key === 'Backspace' && input.value === '' && props.modelValue.length > 0) {
    remove(props.modelValue[props.modelValue.length - 1]);
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Tag :size="13" class="text-muted-foreground/50 shrink-0" />

    <span
      v-for="name in modelValue"
      :key="name"
      class="group inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-semibold"
      :style="{
        background: `linear-gradient(135deg, ${accentFrom}22, ${accentTo}15)`,
        color: accentFrom,
        border: `1px solid ${accentFrom}33`,
      }"
    >
      #{{ name }}
      <button
        type="button"
        :aria-label="`Remove tag ${name}`"
        class="ml-0.5 opacity-50 transition-opacity hover:opacity-100"
        @click="remove(name)"
      >
        <X :size="10" />
      </button>
    </span>

    <div class="relative">
      <input
        v-model="input"
        type="text"
        placeholder="Add tag…"
        aria-label="Add tag"
        class="placeholder:text-muted-foreground/40 text-muted-foreground w-24 bg-transparent text-xs outline-none"
        @focus="focused = true"
        @blur="focused = false"
        @keydown="onKeydown"
      />

      <ul
        v-if="focused && matches.length > 0"
        class="glass absolute top-full left-0 z-30 mt-2 min-w-36 overflow-hidden rounded-2xl py-2"
      >
        <li v-for="name in matches" :key="name">
          <button
            type="button"
            class="text-muted-foreground hover:text-foreground hover:bg-primary/5 flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs transition-colors"
            @mousedown.prevent="commit(name)"
          >
            <Hash :size="10" :style="{ color: accentFrom }" />
            {{ name }}
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
