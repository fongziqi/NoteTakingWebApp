import js from '@eslint/js';
import globals from 'globals';
import pluginVue from 'eslint-plugin-vue';
import configPrettier from 'eslint-config-prettier';

/**
 * Flat ESLint config for both workspaces.
 * `design/` is excluded — it holds the imported React/TSX design reference,
 * which is documentation, not compiled source.
 */
export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', 'design/**'],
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
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'always'],
    },
  },

  // Last: switches off every stylistic rule Prettier already decides.
  // Formatting is never a review topic (plan.md §5).
  configPrettier,
];
