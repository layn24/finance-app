import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  // supabase/functions is Deno (server) code, linted with `deno lint` — the frontend rules
  // (e.g. no service_role) don't apply to it.
  { ignores: ['dist', 'dev-dist', 'coverage', 'src/types/database.ts', 'supabase/functions'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strict, prettier],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Security rules from CLAUDE.md / docs/SEGURIDAD.md
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'dangerouslySetInnerHTML está prohibido (docs/SEGURIDAD.md §3).',
        },
        {
          selector: 'Literal[value=/service_role/i]',
          message: 'La service_role nunca va en el frontend.',
        },
      ],
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'No construir HTML con datos (docs/SEGURIDAD.md §3).' },
        { property: 'outerHTML', message: 'No construir HTML con datos (docs/SEGURIDAD.md §3).' },
      ],
    },
  },
  {
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
)
