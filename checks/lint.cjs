// Optional static checks for the standalone simulator. No build step is required.
const { Linter } = require('eslint')
const { configs } = require('@eslint/js')
const globals = require('globals')
const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')

const page = readFileSync(process.argv[2] || 'nephron_simulator.html', 'utf8')
const scripts = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g))
assert.equal(scripts.length, 1, 'Expected one standalone script')
const options = {
  languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: globals.browser },
  rules: {
    ...configs.recommended.rules,
    'no-empty': ['error', { allowEmptyCatch: true }],
    'no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    'prefer-const': 'warn',
    'no-useless-return': 'warn',
    'no-var': 'error',
    'no-unneeded-ternary': 'warn',
    'no-else-return': 'warn',
    'no-useless-concat': 'warn',
    'no-duplicate-imports': 'error',
    'no-constant-binary-expression': 'error',
    'no-lonely-if': 'warn',
    'no-useless-assignment': 'error',
    'no-sequences': 'error',
    'no-extra-boolean-cast': 'warn',
  },
}
const issues = new Linter().verify(scripts[0][1], options)
const start = page.slice(0, scripts[0].index).split('\n').length - 1
for (const issue of issues) console.log(start + issue.line, issue.ruleId, issue.message)
console.log('ESLint findings', issues.length)
process.exitCode = issues.length ? 1 : 0
