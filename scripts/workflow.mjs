import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readlinkSync } from 'node:fs'
import { join } from 'node:path'
import { checkOwnership, currentAssignment, planBatch } from './batch.mjs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const hash = data => createHash('sha256').update(data).digest('hex')

function reviewBase() {
  const refs = git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes/origin').split('\n')
  const base = ['refs/remotes/origin/HEAD', 'refs/remotes/origin/master', 'refs/heads/master',
    'refs/remotes/origin/main', 'refs/heads/main'].find(ref => refs.includes(ref))
  return base ? git('merge-base', base, 'HEAD').trim() : 'initial'
}

// Hash the final working files so staging previously untracked files keeps the same ID.
function fingerprint(issue, scope, base) {
  if (git('ls-files', '--unmerged')) throw Error('Resolve merge conflicts first')
  const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
  const entries = []
  for (const path of paths.split('\0').filter(Boolean).sort()) {
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat) continue // Deleted in the working tree
    if (stat.isSymbolicLink()) entries.push([path, 'link', readlinkSync(path)])
    else if (stat.isFile()) entries.push([path, stat.mode & 0o111, hash(readFileSync(path))])
    else throw Error(`Review nested repository or special file separately: ${path}`)
  }
  return hash(JSON.stringify([issue, scope, base, entries])).slice(0, 20)
}

function run(command, issue, ...args) {
  if (command === 'plan' && issue && !args.length) {
    const input = readFileSync(issue === '-' ? 0 : issue, 'utf8')
    return JSON.stringify(planBatch(JSON.parse(input)), null, 2)
  }
  if (!['brief', 'base', 'plan-id', 'id', 'verify'].includes(command) || !/^[1-9]\d*$/.test(issue) ||
      (args.length && (args.length !== 2 || args[0] !== '--batch')) || (command === 'plan-id' && !args.length)) {
    throw Error('Usage: node scripts/workflow.mjs plan FILE | brief|base|plan-id|id|verify ISSUE_NUMBER [--batch PLAN]')
  }
  const plan = args.length ? JSON.parse(readFileSync(args[1], 'utf8')) : undefined
  process.chdir(git('rev-parse', '--show-toplevel').trimEnd())
  const job = args.length ? currentAssignment(plan, issue, git) : undefined
  if (command === 'base') return plan?.baseSha ?? reviewBase()
  const main = git('worktree', 'list', '--porcelain', '-z').split('\0')[0].slice('worktree '.length)
  const folder = join(main, 'dossiers', job ? 'assignments' : '')
  const stem = job ? job.branch.replace('/', '-') : `issue-${issue}`
  const path = join(folder, `${stem}-brief.md`)
  if (command === 'brief') {
    mkdirSync(folder, { recursive: true })
    return path
  }
  const parts = readFileSync(path, 'utf8').split(/^## Evidence\r?$/m)
  if (parts.length !== 2 || !parts[0].trim()) throw Error('Expected scope followed by one ## Evidence heading')
  const base = plan?.baseSha ?? reviewBase()
  const scope = job ? JSON.stringify([plan.baseRef, base, job, parts[0]]) : parts[0]
  const planId = hash(scope).slice(0, 20)
  if (command === 'plan-id') return planId
  const id = fingerprint(issue, scope, base)
  if (command === 'verify') {
    const sections = parts[1].split(/^## /m).slice(1)
    const requireVerdict = (role, stamp, verdict) => {
      const current = sections.findLast(section => section.split(/\r?\n/, 1)[0] === `${role} @${stamp}`)
      if (current?.trimEnd().split(/\r?\n/).at(-1) !== `VERDICT: ${verdict}`) {
        throw Error(`Missing or unsuccessful ${role} @${stamp}. Expected ${verdict}.`)
      }
    }
    if (job) {
      checkOwnership(job, base, git)
      requireVerdict('Explorer', planId, 'MAPPED')
      requireVerdict('Architect', planId, 'APPROVED')
    }
    requireVerdict('Challenge', id, 'CLEAR')
    requireVerdict('QA', id, 'PASS')
  }
  return id
}

try {
  console.log(run(...process.argv.slice(2)))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
