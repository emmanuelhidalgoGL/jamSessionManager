import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { planBatch } from './batch.mjs'

const script = fileURLToPath(new URL('./workflow.mjs', import.meta.url))

function setup(t) {
  const tmp = mkdtempSync(join(tmpdir(), 'jam-workflow-'))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const cwd = join(tmp, 'main')
  const git = (...args) => execFileSync('git', ['-C', cwd, ...args], { stdio: 'pipe' })
  const run = (command, dir = cwd, issue = '3', ...args) =>
    execFileSync(process.execPath, [script, command, issue, ...args], { cwd: dir, stdio: 'pipe' }).toString().trim()
  execFileSync('git', ['init', '--quiet', '-b', 'main', cwd])
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'Workflow Test')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'core.hooksPath', '/dev/null')
  copyFileSync(new URL('../.gitignore', import.meta.url), join(cwd, '.gitignore'))
  const brief = run('brief')
  writeFileSync(brief, '# Rotate players\n## Evidence\n')
  return { cwd, tmp, git, run, brief }
}

test('review and QA must both pass for the current files and scope, even before the first commit', t => {
  const { run, git, cwd, brief } = setup(t)
  assert.throws(() => run('brief', cwd, '../2'), /Usage/)
  const id = run('id')
  assert.throws(() => run('verify'), /Challenge/)
  appendFileSync(brief, `## Challenge @${id}\nVERDICT: CLEAR\n`)
  assert.throws(() => run('verify'), /QA/)
  appendFileSync(brief, `## QA @${id}\nVERDICT: PASS\n## Log\nChecked\n`)
  assert.equal(run('verify'), id)
  writeFileSync(brief, `# Revised scope\n## Evidence\n## Challenge @${id}\nVERDICT: CLEAR\n## QA @${id}\nVERDICT: PASS\n`)
  assert.notEqual(run('id'), id)
  assert.throws(() => run('verify'), /Challenge/)
  writeFileSync(brief, `# Rotate players\n## Evidence\n## Challenge @${id}\nVERDICT: CLEAR\n## QA @${id}\nVERDICT: PASS\n`)
  assert.equal(run('verify'), id)
  writeFileSync(join(cwd, 'new file.js'), 'a')
  assert.throws(() => run('verify'), /Challenge/)
  const next = run('id')
  git('add', '--', 'new file.js')
  assert.equal(run('id'), next)
  writeFileSync(join(cwd, 'new file.js'), 'b')
  assert.notEqual(run('id'), next)
})

test('worktrees share briefs and a later failure overrides a pass', t => {
  const { run, tmp, git, brief } = setup(t)
  git('add', '--', '.gitignore')
  git('commit', '-m', 'Fixture')
  const other = join(tmp, 'second checkout')
  git('worktree', 'add', '-b', 'issue-3/rotation', other)
  assert.equal(run('brief', other), brief)
  const id = run('id', other)
  assert.equal(id, run('id'))
  appendFileSync(brief, `## Challenge @${id}\nVERDICT: CLEAR\n## QA @${id}\nVERDICT: PASS\n`)
  assert.equal(run('verify', other), id)
  appendFileSync(brief, `## QA @${id}\nVERDICT: FAIL\n`)
  assert.throws(() => run('verify', other), /QA/)
  writeFileSync(join(other, 'rotation.js'), 'changed')
  git('-C', other, 'add', '--', 'rotation.js')
  const changed = run('id', other)
  git('-C', other, 'commit', '-m', 'Rotation')
  assert.notEqual(changed, id)
  assert.equal(run('id', other), changed)
  assert.equal(run('id'), id)
})

function job(branch, file, options = {}) {
  return { branch, files: [file], goal: 'Test assignment', scope: 'partial', ...options }
}

test('batch planner separates paths, shared interfaces and dependencies while independent work proceeds', () => {
  const roster = job('issue-2/roster', 'src/App.jsx', { scope: 'full', resources: ['queue'] })
  const timer = job('issue-4/timer', 'src/timer.js')
  const view = job('issue-5/view', 'src/app.jsx')
  const rotation = job('issue-3/rotate', 'src/rotation.js', { resources: ['queue'] })
  const integration = job('issue-6/flow', 'src/flow.test.jsx', { dependsOn: [view.branch, rotation.branch] })
  const result = planBatch({ assignments: [integration, roster, timer, view, rotation] })
  assert.deepEqual(result.waves, [[roster.branch, timer.branch], [view.branch, rotation.branch], [integration.branch]])
  assert.equal(result.deferred.length, 2)
  assert.deepEqual(planBatch({ maxParallel: 1, assignments: [roster, timer] }).waves, [[roster.branch], [timer.branch]])
})

test('invalid, missing, cyclic and external prerequisites cannot silently run', () => {
  const first = job('issue-2/reg', 'a', { dependsOn: ['issue-3/q'] })
  const next = job('issue-3/q', 'b', { dependsOn: [first.branch] })
  const other = job('issue-5/data', 'c', { blockedBy: ['needs API'] })
  const missing = job('issue-6/demo', 'd', { dependsOn: ['issue-5/unknown'] })
  const independent = job('issue-4/timer', 'e')
  const plan = planBatch({ assignments: [first, next, other, missing, independent] })
  assert.deepEqual(plan.waves, [[independent.branch]])
  assert.equal(plan.blocked.length, 4)
  assert.throws(() => planBatch({ assignments: [first, first] }), /duplicate/)
  assert.throws(() => planBatch({ assignments: [
    job('issue-2/register', 'register.js', { scope: 'full' }),
    job('issue-2/musicians', 'musicians.js', { scope: 'full' }),
  ] }), /Duplicate full assignment/)
  assert.throws(() => planBatch({ assignments: [{ ...other, blockedBy: 'missing API' }] }), /blockedBy/)
  for (const file of ['../other', 'src/*', '.git/HEAD', '.env.local', '.codex/config.toml', 'dossiers/x']) {
    assert.throws(() => planBatch({ assignments: [job('issue-2/x', file)] }), /project path/)
  }
})

test('plan reads stdin without a Git checkout and keeps dependent work out of the ready wave', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'jam-plan-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const assignments = [
    job('issue-4/clock', 'timer.js'),
    job('issue-4/play', 'session.js', { dependsOn: ['issue-4/clock'], blockedBy: ['awaiting #3'] }),
    job('issue-5/dashboard', 'App.jsx', { dependsOn: ['issue-4/play'] }),
  ]
  const output = execFileSync(process.execPath, [script, 'plan', '-'], {
    input: JSON.stringify({ assignments }), cwd, encoding: 'utf8',
  })
  const plan = JSON.parse(output)
  assert.deepEqual(plan.waves, [['issue-4/clock']])
  assert.deepEqual(plan.blocked, [
    { branch: 'issue-4/play', reasons: ['awaiting #3'] },
    { branch: 'issue-5/dashboard', reasons: ['issue-4/play'] },
  ])
})

test('batch worktrees on master isolate partial briefs, check ownership and reject stale or incomplete evidence', t => {
  const { cwd, tmp, run, git } = setup(t)
  git('branch', '-m', 'master')
  git('add', '--', '.gitignore')
  git('commit', '-m', 'Base')
  const baseSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim()
  assert.equal(run('base'), baseSha)
  const timer = job('issue-6/timer', 'timer test.js')
  const demo = job('issue-6/demo', 'fixtures.js')
  const later = job('issue-3/other', 'fixtures.js')
  const plan = { baseRef: 'refs/heads/master', baseSha, assignments: [timer, demo, later] }
  const manifest = join(tmp, 'wave 1.json')
  writeFileSync(manifest, JSON.stringify(plan))
  const one = join(tmp, 'timer')
  const two = join(tmp, 'demo')
  git('worktree', 'add', '-b', timer.branch, one)
  git('worktree', 'add', '-b', demo.branch, two)
  const batch = (command, dir = one, issue = '6') => run(command, dir, issue, '--batch', manifest)
  assert.deepEqual(JSON.parse(run('plan', cwd, manifest)).waves, [[timer.branch, demo.branch], [later.branch]])
  assert.throws(() => batch('brief', one, '2'), /Wrong issue/)
  const postponed = join(tmp, 'later')
  git('worktree', 'add', '-b', later.branch, postponed)
  assert.throws(() => batch('brief', postponed, '3'), /outside the ready wave/)
  const brief = batch('brief')
  assert.notEqual(brief, batch('brief', two))
  assert.notEqual(brief, run('brief', one, '6'))
  for (const dir of [one, two]) writeFileSync(batch('brief', dir), 'Same scope\n## Evidence\n')
  assert.notEqual(batch('id'), batch('id', two))
  const stamp = batch('plan-id')
  assert.throws(() => batch('verify'), /No assignment changes/)
  writeFileSync(join(one, timer.files[0]), 'test')
  const id = batch('id')
  assert.equal(batch('plan-id'), stamp)
  for (const [role, code, verdict] of [
    ['Explorer', stamp, 'MAPPED'], ['Architect', stamp, 'APPROVED'],
    ['Challenge', id, 'CLEAR'], ['QA', id, 'PASS'],
  ]) {
    assert.throws(() => batch('verify'), new RegExp(role))
    appendFileSync(brief, `## ${role} @${code}\nVERDICT: ${verdict}\n`)
  }
  assert.equal(batch('verify'), id)
  git('-C', one, 'add', '--', timer.files[0])
  assert.equal(batch('verify'), id)
  git('-C', one, 'commit', '-m', 'Timer')
  assert.equal(batch('verify'), id)
  git('-C', one, 'mv', '--', timer.files[0], 'fixtures.js')
  assert.throws(() => batch('verify'), /Outside assignment: fixtures.js/)
  git('-C', one, 'mv', '--', 'fixtures.js', timer.files[0])
  assert.equal(batch('verify'), id)
  appendFileSync(brief, `## QA @${id}\nVERDICT: FAIL\n`)
  assert.throws(() => batch('verify'), /QA/)
  appendFileSync(brief, `## QA @${id}\nVERDICT: PASS\n`)
  writeFileSync(join(one, timer.files[0]), 'changed')
  assert.throws(() => batch('verify'), /Challenge/)
  timer.goal = 'Different acceptance criteria'
  writeFileSync(manifest, JSON.stringify(plan))
  assert.throws(() => batch('verify'), /Explorer/)
  writeFileSync(join(one, 'fixtures.js'), 'wrong assignee')
  assert.throws(() => batch('verify'), /Outside assignment: fixtures.js/)
  git('-C', one, 'add', '--', 'fixtures.js')
  assert.throws(() => batch('verify'), /Outside assignment/)
  git('-C', one, 'commit', '-m', 'Outside assignment')
  assert.throws(() => batch('verify'), /Outside assignment/)
  git('commit', '--allow-empty', '-m', 'Master advances')
  assert.throws(() => batch('verify'), /Base changed/)
})
