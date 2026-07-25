import { onUnmounted } from 'vue';

/**
 * Wraps a function so rapid calls collapse into one, trailing invocation.
 *
 * `flush()` runs any pending call immediately — used when switching notes so an
 * in-flight edit is never lost. `cancel()` drops it. The timer is cleared when
 * the owning component unmounts.
 */
export function useDebounceFn(fn, delay = 400) {
  let timer = null;
  let pendingArgs = null;

  const cancel = () => {
    clearTimeout(timer);
    timer = null;
    pendingArgs = null;
  };

  const flush = () => {
    if (timer === null) return undefined;
    const args = pendingArgs;
    cancel();
    return fn(...args);
  };

  const debounced = (...args) => {
    pendingArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      pendingArgs = null;
      fn(...args);
    }, delay);
  };

  debounced.cancel = cancel;
  debounced.flush = flush;

  onUnmounted(cancel);

  return debounced;
}
