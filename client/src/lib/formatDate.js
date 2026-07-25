const DAY_MS = 86_400_000;

/** Short, relative label for the note list: "Today", "3d ago", "24 Jul". */
export function formatRelative(timestamp) {
  const days = Math.floor((Date.now() - timestamp) / DAY_MS);

  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Full date for the editor toolbar: "24 Jul 2026". */
export function formatFull(timestamp) {
  return new Date(timestamp).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const countWords = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);
