// Publish the committed HTML directly from Git, without switching branches
// or copying untracked files from the working tree.
const { execFileSync } = require('node:child_process')

const git = (args, input) => execFileSync('git', args, { input, encoding: 'utf8' }).trim()
git([
  'fetch',
  '--no-tags',
  'origin',
  'refs/heads/main:refs/remotes/origin/main',
  'refs/heads/gh-pages:refs/remotes/origin/gh-pages',
])

const source = git(['rev-parse', 'refs/remotes/origin/main'])
const parent = git(['rev-parse', 'refs/remotes/origin/gh-pages'])
const published = git(['ls-tree', '--name-only', parent])
if (published !== '.nojekyll\nindex.html') {
  throw new Error('Unexpected files on gh-pages. Review that branch before publishing.')
}

const html = git(['rev-parse', source + ':nephron_simulator.html'])
const empty = git(['hash-object', '-w', '--stdin'], '')
const tree = git(['mktree'], `100644 blob ${empty}\t.nojekyll\n100644 blob ${html}\tindex.html\n`)
if (tree === git(['rev-parse', parent + '^{tree}'])) {
  console.log('GitHub Pages already serves the current simulator.')
} else {
  const commit = git(['commit-tree', tree, '-p', parent, '-m', 'Publish simulator from ' + source])
  git(['push', 'origin', commit + ':refs/heads/gh-pages'])
  console.log('Published gh-pages commit ' + commit + '. GitHub Pages will now deploy it.')
}
