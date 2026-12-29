import js from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['dist/**','.local-tools/**','.playwright-mcp/**','assets/**'] },
  {
    ...js.configs.recommended,
    files:['*.js','pro/*.js','tools/*.mjs','*.mjs'],
    languageOptions: {globals: globals.browser}
  },
  {
    files:['tools/*.mjs','*.mjs','vite.config.js','eslint.config.js'],
    languageOptions:{globals: globals.node}
  }
]
