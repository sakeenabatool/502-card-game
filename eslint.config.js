// ESLint setup: shared Expo rules (flat config) for the whole project, plus Jest globals in test files.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const jestGlobals = Object.fromEntries(
  ['describe', 'it', 'test', 'expect', 'jest', 'beforeEach', 'afterEach', 'beforeAll', 'afterAll'].map(
    (name) => [name, 'readonly'],
  ),
);

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'node_modules/*'],
  },
  {
    files: ['**/__tests__/**/*.js', '**/*.test.js'],
    languageOptions: { globals: jestGlobals },
  },
]);
