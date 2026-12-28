// ESLint (flat config). Objetivo: que CI cace errores reales (undef, hooks
// mal usados, duplicados) sin exigir hoy una reescritura del código legacy:
// las reglas cosméticas/de estilo quedan como warnings y Prettier se aplica
// archivo a archivo cuando se toca código (no reformatos masivos).
import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'public/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        // Inyectado por vite.config (define) en tiempo de build.
        __BUILD_ID__: 'readonly',
      },
    },
    plugins: {
      react,
      'react-hooks': reactHooks,
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      // Código legacy JS sin PropTypes ni TS: no exigirlos.
      'react/prop-types': 'off',
      // Variables sin usar: aviso (se endurecerá a error a medida que se limpie).
      'no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      // Reglas de hooks: rules-of-hooks es error (bug real); deps solo aviso.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Reglas nuevas del React Compiler (eslint-plugin-react-hooks v6):
      // exigen un estilo funcional puro que el código actual no cumple en
      // ~70 puntos (refs mutables, Date.now() en handlers…). Quedan como
      // aviso hasta una refactor dedicado; no deben bloquear CI hoy.
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      // Vite usa el runtime JSX automático: no hace falta importar React.
      'react/react-in-jsx-scope': 'off',
      // Comillas/apóstrofes en texto JSX: cosmético, solo aviso.
      'react/no-unescaped-entities': 'warn',
    },
  },
  {
    // Tests: globals de vitest incluidos vía imports explícitos, sin cambios.
    files: ['**/*.test.{js,jsx}'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  prettier,
];
