/**
 * The fixed 5-preset palette the color picker offers — must mirror
 * server/src/lib/noteGradients.js exactly, since the server rejects any pair
 * that isn't one of these five.
 */
export const NOTE_GRADIENTS = [
  { from: '#8b5cf6', to: '#d946ef' },
  { from: '#3b82f6', to: '#14b8a6' },
  { from: '#f43f5e', to: '#f97316' },
  { from: '#10b981', to: '#84cc16' },
  { from: '#f59e0b', to: '#f97316' },
];
