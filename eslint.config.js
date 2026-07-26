import js from '@eslint/js';
import globals from 'globals';
import pluginVue from 'eslint-plugin-vue';
import configPrettier from 'eslint-config-prettier';

/**
 * Flat ESLint config for both workspaces.
 * `design/` and `vue-js-note-management-apps/` are excluded — they hold the
 * imported design reference and its raw Claude Design handoff bundle
 * (vendored support scripts, not code we wrote or compile).
 */
export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      'design/**',
      'vue-js-note-management-apps/**',
    ],
  },

  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],

  // Server — Node environment
  {
    files: ['server/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
    // Vue's recommended preset above has no `files` filter of its own for
    // several rules, so it applies to every .js file in the repo — including
    // the server, which has no Vue at all. `one-component-per-file` in
    // particular false-positives on any plain function called twice with an
    // object-literal argument (e.g. two createApp({...}) calls in a test).
    rules: {
      'vue/one-component-per-file': 'off',
    },
  },

  // Client — browser environment
  {
    files: ['client/**/*.{js,vue}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser },
    },
  },

  // Tests — Vitest globals in both workspaces
  {
    files: ['**/tests/**/*.js', '**/*.test.js'],
    languageOptions: {
      globals: { ...globals.node, ...globals.vitest },
    },
  },

  // Project-wide rules. `var` is banned outright per the JS-focus criterion.
  {
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': ['warn', { allow: ['log', 'warn', 'error'] }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'always'],
    },
  },

  // Last: switches off every stylistic rule Prettier already decides.
  // Formatting is never a review topic (plan.md §5).
  configPrettier,
];
