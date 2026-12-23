---
name: batch
description: Plan or coordinate parallel jamSessionManager issues and partial assignments in Git worktrees. Use for dependency grouping, parallel execution, resuming a wave or delivering a batch of PRs.
---

# Coordinate a batch

The coordinator owns scheduling, Git operations, the run log and publication. Give each assignment one implementation worker and four independent specialist passes. An assignment may cover part of an issue. Only its agreed acceptance criteria count toward its verdict.

## Establish intent

Interpret these as instructions to Codex. Equivalent natural language works.

| Request | Outcome |
| --- | --- |
| `$batch 2 3 4 5 6 --plan-only` or a feasibility question | Read-only plan with dependencies, conflicts, proposed splits and merge order |
| `$batch 2 4 5 --local` | Implement the agreed ready assignments and verify locally |
| `$batch 2 4 5 --pr` | Also commit, push and open one PR per verified assignment |
| `$batch --resume <run>` | Reconcile recorded work and continue within the authorized scope |

Honor explicit requests for local commits, limits such as `--max-parallel 2`, and specific issues, waves or bases. With no delivery request keep work local. `--no-pr` means local only. Planning takes precedence over execution. A resume or retry never expands permission. Respect requests to pause or cancel.

## Plan against the actual base

1. Read the live issues, clarifying comments, open PRs and target branch. Check repository identity, default branch (currently `master`), existing worktrees, local edits and the exact base commit. Use GitHub reads for planning if local refs are stale. Do not infer a dependency is available from a closed issue, a pending PR or the coordinator's current branch.
2. Dispatch an `explorer` per candidate within available capacity. Compare exact paths, shared data shapes, consumers, fixtures, styles, scripts, manifests, lockfiles and runtime resources. Give each shared change one owner. Agree interface details before parallel consumers begin. If overlap remains uncertain, serialize those changes.
3. Split only where a deliverable can be tested independently. Keep every omitted criterion and prerequisite visible. A full issue keeps all its dependencies. A partial assignment can proceed early only when its own prerequisites are met. For example, #2 can own registration while #4 tests a standalone elapsed clock and #5 renders sample dashboard props. Defer real playback and dashboard integration. Give #6 rotation and timer tests to their respective owners once, then finish the demo and end-to-end flow later.
4. Use [the plan format and checks](references/coordination.md) to group assignments. Report why each deferred or blocked item must wait, including cycles, unknown dependencies and duplicate work. If a split materially changes what the user requested, present it as an option and proceed with independent authorized work.
5. **Stop here for planning.** No files, worktrees, branches, installs, commits or remote changes. Use stdin for the planner. If agents are unavailable, label locally inferred maps.

## Execute one ready wave at a time

Read [coordination.md](references/coordination.md) before execution. It defines the exact command arguments, assignment brief and recovery rules. Apply them to every nested skill.

- Fetch and pin the authorized base. Save the plan and run log outside the tracked project. Create isolated worktrees for the first ready group. Check for existing work before creating anything. Assign one owner per branch, brief and working directory. Give each worker its own dependency install, test output, browser state and port.
- Use the stages of `$autopilot` once per assignment. Pass the partial scope and batch arguments throughout. Schedule specialists from the coordinator when workers cannot delegate. Queue stages when capacity is limited. An implementation worker must never certify its own assignment.
- **Plan** with `$ticket`. An independent Explorer checks paths on the pinned base. Reuse a planning map only if it came from that specialist for the same scope and revision. An independent Architect checks the exact plan, integration points and criterion-to-test mapping. Resolve blockers before implementation.
- **Implement** only owned files and tests. Stop conflicting writers on unexpected overlap, revise ownership and replan affected assignments. Independent work continues.
- **Review** with `$challenge` using a fresh Devil's Advocate, followed by `$regress` with a separate QA Tester. Require actual checks and applicable UI flows. Recheck both after any fix. Bound correction attempts as in `$autopilot`. Record unresolved failures or unavailable specialists as blocked. Never substitute a self-review or skipped suite for a pass.
- **Deliver** successful assignments independently via `$ship-pr` within the requested scope. Recheck all four verdicts, exact changed paths and current base. Partial PRs say `Part of #N` and list deferred work. Use `Closes #N` only for full coverage. Never merge as part of batch.
- **Report** issue and slice, branch, checkout, base, four specialist outcomes, checks, commit, PR link or local state, remaining acceptance criteria, blockers and recommended merge order. Wait for actual prerequisite integration before dependent work. Refresh the base, run combined checks and recalculate the next authorized group.
