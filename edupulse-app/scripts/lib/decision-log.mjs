export function decisionLogProblems(changedPaths, ledgerExists) {
  const changed = new Set(changedPaths.map(path => path.replaceAll('\\', '/')))
  const repositoryChanges = [...changed].filter(path => path !== 'decisions.md')
  const problems = []

  if (!ledgerExists) problems.push('The required root decisions.md file is missing or empty.')
  if (repositoryChanges.length && !changed.has('decisions.md')) {
    problems.push(`EduPulse changes must include a decisions.md update. Changed files:\n${repositoryChanges.map(path => `  - ${path}`).join('\n')}`)
  }

  return problems
}
