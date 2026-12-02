// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // React Three Fiber elements (<mesh>, <pointLight> ...) take three.js
    // properties that the DOM-oriented rule doesn't know about.
    files: ['src/world/**/*.tsx'],
    rules: { 'react/no-unknown-property': 'off' },
  },
]);
