import next from 'eslint-config-next/core-web-vitals'
import typescript from 'eslint-config-next/typescript'

const config = [
  { ignores: ['.next/', 'drizzle/', 'playwright-report/', 'test-results/', 'next-env.d.ts'] },
  ...next,
  ...typescript,
  {
    // Words belong in src/text, so that every screen can be shown in Filipino.
    files: ['src/**/*.tsx'],
    rules: {
      'react/jsx-no-literals': ['error', { allowedStrings: [' '] }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name=/^(alt|aria-label|hint|label|placeholder|title)$/] > Literal',
          message: 'Put words in src/text.',
        },
      ],
    },
  },
]

export default config
