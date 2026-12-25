// What the types cannot say about the code. `pnpm lint` runs it.
import expo from 'eslint-config-expo/flat.js';

export default [
  { ignores: ['**/dist/', '**/ios/', '**/android/', '**/.expo/', 'docs/'] },
  ...expo,
  {
    rules: {
      // tsc and Deno resolve the imports, and know each platform's types.
      'import/no-unresolved': 'off', 'import/namespace': 'off',
      // The end of a timer or of a rest is an event that only the clock tells.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    // The types have it and Hermes, the phone's engine, does not: it only fails on the phone.
    files: ['apps/mobile/src/**', 'packages/rules/src/**'],
    rules: { 'no-restricted-syntax': ['error', { selector: "MemberExpression[property.name='toSorted']", message: 'Hermes has no toSorted: sort a copy.' }] },
  },
];
