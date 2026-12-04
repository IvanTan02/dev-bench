import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'src-tauri', 'design', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Hard rule 4: native APIs only through src/lib.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@tauri-apps/*'], message: 'Import native APIs via src/lib/native.ts.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/lib/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Hard rule 3: tools never import other tools.
    files: ['src/tools/*/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@tauri-apps/*'], message: 'Import native APIs via src/lib/native.ts.' },
            {
              group: ['../*', '@/tools/*', '!@/tools/types'],
              message: 'Tools must not import other tools. Move shared code to src/ui or src/lib.',
            },
          ],
        },
      ],
    },
  },
  {
    // Hard rule 2: logic.ts is pure.
    files: ['src/tools/*/logic.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-dom',
                'react/*',
                '@tauri-apps/*',
                '@/ui/*',
                '@/app/*',
                '../*',
              ],
              message: 'logic.ts must stay pure: no React, DOM, UI or native imports.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
