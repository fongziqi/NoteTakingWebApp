/**
 * The fixed accent palette from the design (design/README.md).
 * A new note is assigned one at random; the server is the authority on this,
 * so the client never invents colours.
 */
export const NOTE_GRADIENTS = [
  { from: '#8b5cf6', to: '#d946ef' }, // violet → fuchsia
  { from: '#3b82f6', to: '#14b8a6' }, // blue → teal
  { from: '#f43f5e', to: '#f97316' }, // rose → orange
  { from: '#10b981', to: '#84cc16' }, // emerald → lime
  { from: '#f59e0b', to: '#f97316' }, // amber → orange
];

export const randomGradient = () =>
  NOTE_GRADIENTS[Math.floor(Math.random() * NOTE_GRADIENTS.length)];
