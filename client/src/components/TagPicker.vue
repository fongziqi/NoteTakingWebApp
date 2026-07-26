<script setup>
import { ref, computed } from 'vue';
import { Tag, X, Hash } from '@lucide/vue';

const props = defineProps({
  modelValue: { type: Array, required: true },
  suggestions: { type: Array, default: () => [] },
  accentFrom: { type: String, default: '#059669' },
  accentTo: { type: String, default: '#65a30d' },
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
    <Tag :size="12" class="text-foreground/40 shrink-0" />

    <span
      v-for="name in modelValue"
      :key="name"
      class="group inline-flex items-center gap-1 rounded-[11px] px-[10px] py-[5px] text-sm font-bold"
      :style="{
        background: `linear-gradient(135deg, ${accentFrom}18, ${accentTo}10)`,
        color: accentFrom,
        border: `1px solid ${accentFrom}30`,
      }"
    >
      #{{ name }}
      <button
        type="button"
        :aria-label="`Remove tag ${name}`"
        class="hover:text-destructive ml-0.5 opacity-60 transition-opacity hover:opacity-100"
        @click="remove(name)"
      >
        <X :size="9" />
      </button>
    </span>

    <div class="relative">
      <input
        v-model="input"
        type="text"
        placeholder="Add tag…"
        aria-label="Add tag"
        class="placeholder:text-muted-foreground/40 text-muted-foreground w-[90px] bg-transparent text-base outline-none"
        @focus="focused = true"
        @blur="focused = false"
        @keydown="onKeydown"
      />

      <ul
        v-if="focused && matches.length > 0"
        class="dialog-surface absolute top-full left-0 z-30 mt-1.5 min-w-36 overflow-hidden rounded-[14px] p-1.5"
      >
        <li v-for="name in matches" :key="name">
          <button
            type="button"
            class="hover:bg-foreground/5 hover:text-foreground flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-base text-[#57534e] transition-colors"
            @mousedown.prevent="commit(name)"
          >
            <Hash :size="9" class="opacity-50" />
            {{ name }}
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
