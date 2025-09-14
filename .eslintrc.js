module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: 'tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
    ecmaVersion: 2022,
  },
  plugins: [
    '@typescript-eslint',
    'sonarjs',
    'unicorn',
    'rxjs',
  ],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-requiring-type-checking',
    'plugin:sonarjs/recommended',
    'plugin:unicorn/recommended',
    'plugin:rxjs/recommended',
  ],
  root: true,
  env: {
    node: true,
    jest: true,
    es2022: true,
  },
  ignorePatterns: ['.eslintrc.js', 'dist/', 'node_modules/', '*.js'],
  rules: {
    // ===== TypeScript правила =====
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/prefer-nullish-coalescing': 'error',
    '@typescript-eslint/prefer-optional-chain': 'error',
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/await-thenable': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    '@typescript-eslint/require-await': 'error',
    '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    '@typescript-eslint/prefer-as-const': 'error',
    '@typescript-eslint/ban-ts-comment': 'error',
    '@typescript-eslint/no-non-null-assertion': 'error',
    '@typescript-eslint/prefer-readonly': 'error',
    '@typescript-eslint/prefer-readonly-parameter-types': 'off', // Слишком строгое для NestJS
    '@typescript-eslint/strict-boolean-expressions': 'off', // Может быть слишком строгим

    // ===== Общие правила =====
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'no-debugger': 'error',
    'no-alert': 'error',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-script-url': 'error',
    'no-return-assign': 'error',
    'no-sequences': 'error',
    'no-throw-literal': 'error',
    'no-unmodified-loop-condition': 'error',
    'no-unused-expressions': 'error',
    'no-useless-call': 'error',
    'no-useless-concat': 'error',
    'no-useless-return': 'error',
    'prefer-promise-reject-errors': 'error',
    'require-await': 'off', // Используем TypeScript версию

    // ===== Import правила (базовые) =====
    'no-duplicate-imports': 'error',

    // ===== SonarJS правила =====
    'sonarjs/cognitive-complexity': ['error', 15],
    'sonarjs/no-duplicate-string': ['error', { threshold: 5 }],
    'sonarjs/no-identical-functions': 'error',
    'sonarjs/no-redundant-boolean': 'error',
    'sonarjs/no-unused-collection': 'error',
    'sonarjs/prefer-immediate-return': 'error',
    'sonarjs/prefer-single-boolean-return': 'error',

    // ===== Unicorn правила (настроенные для NestJS) =====
    'unicorn/prevent-abbreviations': [
      'error',
      {
        allowList: {
          args: true,
          ctx: true, // Для Telegraf контекста
          req: true,
          res: true,
          env: true,
          db: true,
          id: true,
          url: true,
          dto: true, // Data Transfer Object
          api: true,
          http: true,
          config: true,
          auth: true,
          async: true,
          sync: true,
          temp: true,
          max: true,
          min: true,
          avg: true,
        },
      },
    ],
    'unicorn/filename-case': [
      'error',
      {
        cases: {
          kebabCase: true,
          camelCase: true,
        },
        ignore: ['\\.entity\\.ts$', '\\.dto\\.ts$', '\\.interface\\.ts$'],
      },
    ],
    'unicorn/no-null': 'off', // TypeScript allows null
    'unicorn/prefer-module': 'off', // We use CommonJS for config files
    'unicorn/prefer-top-level-await': 'off', // Not always appropriate
    'unicorn/no-array-reduce': 'off', // Reduce is useful
    'unicorn/no-array-for-each': 'off', // forEach is fine
    'unicorn/prefer-spread': 'error',
    'unicorn/prefer-ternary': 'error',
    'unicorn/consistent-function-scoping': 'error',

    // ===== RxJS правила =====
    'rxjs/no-async-subscribe': 'error',
    'rxjs/no-ignored-observable': 'error',
    'rxjs/no-nested-subscribe': 'error',
    'rxjs/no-unbound-methods': 'error',
    'rxjs/throw-error': 'error',
    'rxjs/prefer-observer': 'error',

    // ===== Форматирование =====
    'quotes': ['error', 'single', { avoidEscape: true }],
    'semi': ['error', 'always'],
    'comma-dangle': ['error', 'always-multiline'],
  },
  settings: {},
  overrides: [
    {
      // Специальные правила для тестовых файлов
      files: ['**/*.spec.ts', '**/*.test.ts', '**/test/**/*.ts'],
      env: {
        jest: true,
      },
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        'sonarjs/no-duplicate-string': 'off',
        'unicorn/consistent-function-scoping': 'off',
      },
    },
    {
      // Специальные правила для конфигурационных файлов
      files: ['*.config.js', '*.config.ts', '.eslintrc.js'],
      rules: {
        'unicorn/prefer-module': 'off',
        '@typescript-eslint/no-var-requires': 'off',
      },
    },
    {
      // Специальные правила для миграций базы данных
      files: ['**/migrations/*.ts'],
      rules: {
        'unicorn/filename-case': 'off',
        '@typescript-eslint/no-explicit-any': 'off',
      },
    },
  ],
};
