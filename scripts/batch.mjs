// Plan only. Creating worktrees, running agents and publishing remain coordinator actions.
const key = value => value.normalize('NFC').toLowerCase()
const validBranch = /^issue-([1-9]\d*)\/[a-z0-9]+(?:-[a-z0-9]+)*$/

function validate(plan) {
  if (!Array.isArray(plan.assignments) || !plan.assignments.length) throw Error('Expected assignments')
  if (plan.maxParallel !== undefined && (!Number.isSafeInteger(plan.maxParallel) || plan.maxParallel < 1)) {
    throw Error('maxParallel must be a positive integer')
  }
  const names = new Set()
  const fullIssues = new Set()
  for (const job of plan.assignments) {
    const issue = typeof job.branch === 'string' && validBranch.exec(job.branch)?.[1]
    if (!issue || names.has(job.branch)) throw Error(`Invalid or duplicate branch: ${job.branch}`)
    names.add(job.branch)
    if (!['full', 'partial'].includes(job.scope) || typeof job.goal !== 'string' || !job.goal.trim() || !job.files?.length) {
      throw Error(`Missing scope, goal or files for ${job.branch}`)
    }
    if (job.scope === 'full') {
      if (fullIssues.has(issue)) throw Error(`Duplicate full assignment for issue #${issue}`)
      fullIssues.add(issue)
    }
    for (const field of ['files', 'dependsOn', 'resources', 'blockedBy']) {
      const items = job[field] ?? []
      if (!Array.isArray(items) || items.some(value => typeof value !== 'string' || !value.trim())) {
        throw Error(`Invalid ${field} for ${job.branch}`)
      }
    }
    for (const file of job.files) {
      if (file.split('/').some(part => ['', '.', '..', '.git'].includes(key(part))) ||
          /[\\*?\x00-\x1f]/.test(file) || /^(dossiers\/|\.codex\/config\.toml$)/i.test(file) ||
          /(^|\/)\.env($|\.(?!example$))/i.test(file)) {
        throw Error(`Expected an exact project path: ${file}`)
      }
    }
  }
}

function conflict(a, b) {
  if (a.branch.split('/')[0] === b.branch.split('/')[0] && [a.scope, b.scope].includes('full')) {
    return 'overlapping issue scope'
  }
  for (const file of a.files) {
    const path = key(file)
    if (b.files.some(other => path === key(other) || path.startsWith(key(other) + '/') || key(other).startsWith(path + '/'))) {
      return file
    }
  }
  return a.resources?.find(r => b.resources?.some(other => key(r) === key(other)))
}

export function planBatch(plan) {
  validate(plan)
  const pending = new Map(plan.assignments.map(job => [job.branch, job]))
  const waves = []
  const deferred = []
  const scheduled = new Set()
  const capacity = plan.maxParallel ?? Infinity
  while (pending.size) {
    const wave = []
    for (const job of pending.values()) {
      if (job.blockedBy?.length || job.dependsOn?.some(name => !scheduled.has(name))) continue
      let reason
      for (const owner of wave) {
        const shared = conflict(job, owner)
        if (shared) {
          reason = `${shared} shared with ${owner.branch}`
          break
        }
      }
      if (!reason && wave.length >= capacity) reason = 'capacity'
      if (reason) deferred.push({ wave: waves.length + 1, branch: job.branch, reason })
      else wave.push(job)
    }
    if (!wave.length) break
    waves.push(wave.map(job => job.branch))
    for (const job of wave) {
      scheduled.add(job.branch)
      pending.delete(job.branch)
    }
  }
  const blocked = [...pending.values()].map(job => ({
    branch: job.branch,
    reasons: [...(job.blockedBy ?? []), ...(job.dependsOn ?? []).filter(name => !scheduled.has(name))],
  }))
  return { waves, deferred, blocked }
}

export function currentAssignment(plan, issue, git) {
  const { waves } = planBatch(plan)
  const branch = git('branch', '--show-current').trim()
  const job = plan.assignments.find(item => item.branch === branch)
  if (!job || !branch.startsWith(`issue-${issue}/`) || !waves[0]?.includes(branch)) {
    throw Error(`Wrong issue, branch or assignment outside the ready wave: ${branch}`)
  }
  const { baseRef, baseSha } = plan
  if (!/^refs\/(heads|remotes)\//.test(baseRef) || !/^[0-9a-f]{40}$/.test(baseSha)) {
    throw Error('Execution requires a full baseRef and baseSha')
  }
  git('check-ref-format', baseRef)
  if (git('rev-parse', '--verify', baseRef).trim() !== baseSha ||
      git('merge-base', baseSha, 'HEAD').trim() !== baseSha) {
    throw Error('Base changed or missing from assignment. Refresh and replan.')
  }
  return job
}

// Include both sides of renames and work hidden by a staged/unstaged cancellation.
export function checkOwnership(job, baseSha, git) {
  const names = (...args) => git(...args).split('\0').filter(Boolean)
  const diff = (...args) => names('diff', '--no-renames', '--name-only', '-z', ...args, '--')
  const untracked = names('ls-files', '--others', '--exclude-standard', '-z')
  const files = new Set([...diff(baseSha, 'HEAD'), ...diff('--cached'), ...diff(), ...untracked])
  const outside = [...files].filter(file => !job.files.includes(file))
  if (outside.length) throw Error(`Outside assignment: ${outside.join(', ')}`)
  if (!untracked.length && !diff(baseSha).length) {
    throw Error('No assignment changes to deliver')
  }
}
