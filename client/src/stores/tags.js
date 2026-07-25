import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { tagsApi } from '@/api/tags.js';

export const useTagsStore = defineStore('tags', () => {
  const tags = ref([]);
  const error = ref('');

  /** Just the names, for the editor's autocomplete. */
  const names = computed(() => tags.value.map((tag) => tag.name));

  async function fetchTags() {
    try {
      const { data } = await tagsApi.list();
      tags.value = data;
      error.value = '';
    } catch (caught) {
      error.value = caught.message;
    }
  }

  async function removeTag(id) {
    const previous = tags.value;
    tags.value = tags.value.filter((tag) => tag.id !== id);

    try {
      await tagsApi.remove(id);
    } catch (caught) {
      tags.value = previous;
      error.value = caught.message;
      throw caught;
    }
  }

  function reset() {
    tags.value = [];
    error.value = '';
  }

  return { tags, names, error, fetchTags, removeTag, reset };
});
