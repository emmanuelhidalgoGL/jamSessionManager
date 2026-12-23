# Parallel work reference

## Plan and files

Use the coordinator's absolute path to `scripts/workflow.mjs` as `WF`. Keep its sibling `batch.mjs` available. From any checkout, `node "$WF" plan -` reads JSON from stdin and prints a schedule without writing files. This example is illustrative. Confirm the paths and scope against the current issues.

```json
{
  "maxParallel": 3,
  "assignments": [
    {
      "branch": "issue-2/musicians", "scope": "full",
      "goal": "Register, edit and manage available musicians without rewriting history",
      "files": ["src/RosterEditor.jsx", "src/session.js", "src/session.test.js", "src/App.jsx", "src/App.test.jsx", "src/styles.css"],
      "resources": ["queue"]
    },
    {
      "branch": "issue-4/timer-engine", "scope": "partial",
      "goal": "Compute elapsed time, pause and resume with an injected clock",
      "files": ["src/timer.js", "src/timer.test.js"]
    },
    {
      "branch": "issue-5/dashboard-layout", "scope": "partial",
      "goal": "Render the dashboard in isolation with test-only sample props",
      "files": ["src/Dashboard.jsx", "src/Dashboard.module.css", "src/Dashboard.test.jsx"]
    },
    {
      "branch": "issue-3/rotation", "scope": "full",
      "goal": "Generate fair lineups and advance rotation on completion",
      "files": ["src/rotation.js", "src/rotation.test.js", "src/session.js", "src/session.test.js"],
      "dependsOn": ["issue-2/musicians"], "resources": ["queue"]
    }
  ]
}
```

- Use unique `issue-N/slug` branch names and exact repository-relative file names. Include both sides of renames. Give common state, contracts or exclusive runtime resources the same `resources` key. The planner rejects duplicate branches and multiple full assignments for the same issue. Each partial assignment owns distinct criteria.
- `dependsOn` names other branches in the plan. Use arrays of strings for `files`, `dependsOn`, `resources` and `blockedBy`. For example, a playback assignment waiting on an issue outside the batch includes `"blockedBy": ["awaiting #3"]`. Omit satisfied prerequisites only after verifying their behavior in the base. Validate dependencies from issue text yourself. The helper schedules the declarations it receives.
- `waves` uses input order to break ties. `deferred` explains capacity and ownership conflicts. Trace the reasons in `blocked` to find dependency cycles, missing branches and blocked prerequisites. Continue independent assignments. Only the first group is executable per saved plan. Later groups are forecasts. Capacity limits can also be handled by queuing workers within that group.
- Before execution fetch the selected remote and add top-level `baseRef` (such as `refs/remotes/origin/master`) and `baseSha` (the full result of `git rev-parse --verify "$baseRef"`). For an offline plan, clearly identify the last known base. Defer publishing if the remote cannot be verified. If the repo has no committed base, report the prerequisite. Never initialize it without authorization.
- Save an immutable plan and an append-only status log under the primary checkout's ignored `dossiers/batches/<run>/`. Confirm ignore rules first. Use a fresh version on replanning. Set `PLAN` to its absolute JSON path. Check `node "$WF" plan "$PLAN"` before dispatch. Log the user's scope, base, accepted and deferred criteria, owners, paths, checkouts, allocated ports and current steps. Only the coordinator writes these records.

## Worktree setup and handoff

Check `git worktree list --porcelain`, local and remote refs, open and merged PRs, and any previous owner. Never claim an in-use branch or reuse a directory of unknown origin. Avoid duplicate work across runs. Resume only a verified matching branch, checkout and assignment. If unrelated edits or an interrupted Git operation exist there, preserve them and isolate the affected work.

Create a worktree outside the project directory using `git worktree add -b "$branch" "$checkout" "$baseSha"`. Check the path, branch, starting SHA and status before assigning it. Use a unique available port with strict port binding, separate browser context, temporary directory and output paths. Run `pnpm install --frozen-lockfile` per checkout as needed. Never share a writable node_modules directory or copy secrets. If worktrees are unavailable, use a clean isolated checkout sequentially where feasible and identify any missing verification capability.

The workflow can be local to the coordinator. Give agents the **absolute checkout**, role instructions from `.codex/agents/`, applicable AGENTS.md, issue and scope, owned files, base SHA, test environment, brief path and required output. Use the coordinator's skill files and helper paths if absent in the worker. Never add copies of the workflow to a feature diff. Run commands with the assignment's working directory explicitly set. Restrict edits to the assigned worker. Other agents read and return findings.

## Evidence and gates

Every workflow command, including those in nested skills, uses the same plan argument from the assignment checkout. Substitute its actual issue number for `N`. Standalone issue briefs and standalone verification cannot certify a batch assignment.

```sh
node "$WF" base "$N" --batch "$PLAN"
node "$WF" brief "$N" --batch "$PLAN"
node "$WF" plan-id "$N" --batch "$PLAN"
node "$WF" id "$N" --batch "$PLAN"
node "$WF" verify "$N" --batch "$PLAN"
```

Use the returned brief path. Keep the issue URL, update time, agreed criteria, exclusions, dependencies, file ownership, Explorer map and Architect contract above the single `## Evidence` heading. For a partial assignment keep the other criteria explicitly deferred. Before implementation have both planning specialists confirm the final scope. Calculate the plan ID from that settled scope. If it changes, have them revalidate it. Record their actual results below the heading.

| Section heading with actual ID substituted | Required last line | Source |
| --- | --- | --- |
| `## Explorer @PLAN_ID` | `VERDICT: MAPPED` | Confirmed paths, consumers and prerequisites |
| `## Architect @PLAN_ID` | `VERDICT: APPROVED` | Reviewed plan and test mapping with no unresolved blocker |
| `## Challenge @ID` | `VERDICT: CLEAR` | Independent static review of the current change |
| `## QA @ID` | `VERDICT: PASS` | Independent execution against that same change |

Include date, specialist identity and evidence in each section. Record actual negative outcomes as BLOCKED or FAIL. Append a separate `## Log` heading for other notes. The coordinator translates planning reports to the two planning verdicts only after positive confirmation. The checker validates recorded evidence. It cannot authenticate agent identity or run a specialist itself.

Check the change ID before and after each review. Review the pinned base through HEAD plus staged, unstaged and untracked changes. Discard results on drift. Run focused tests, `pnpm test`, `pnpm build` and applicable user flows. Keep baseline checks isolated. Missing evidence is a blocker. The latest section for each role and matching ID wins.

## Delivery and recovery

1. Recheck actual paths, responsibilities and cross-assignment compatibility before delivery. Compare staged, unstaged, committed and untracked files, including both names in a rename. Run combined tests in an isolated disposable checkout when changes interact. If they conflict, resolve ownership and sequence the integration. Never use the user's working tree as a scratch merge.
2. Refresh the remote base and issue before delivery. If either changed materially, refresh affected plans. When the base advances, first exclude assignments already merged. For remaining assignments, a new base SHA requires bringing the assignment up to date without rewriting published history, a new plan and fresh specialist checks. Do not bypass a failed base check. A changed file after review requires fresh Challenge and QA. Unexpected paths need new ownership and a reviewed plan.
3. Run batch `verify` before delivery, after staging named paths and after committing. Confirm the staged diff contains all intended edits, no unstaged or untracked changes remain, and HEAD matches the verified tree before pushing. Review the complete branch diff for accidental changes. Avoid force pushes. If publication is authorized, check the remote head and existing PRs before pushing and again before opening a PR. Reuse matching open PRs. Reconcile closed, merged or divergent branches before acting. Record and verify the PR URL, base, head SHA and CI status. Distinguish local QA from pending or failing remote checks.
4. On interruption, cancellation, test failure, rejected operation or unavailable service, checkpoint affected assignments. Resume by comparing logged state to actual worktrees, changes, issue, PR, refs and verdicts. Retry only incomplete steps and bounded corrections. Check remote state after a timeout before retrying writes. Preserve uncommitted work. Shut down only processes owned by the batch. Clean up only authorized, clean worktrees whose work is safely retained.
5. After user merges, confirm the changes are present on the refreshed base even for squash merges. Run combined checks, then replan remaining scope. Never mark deferred acceptance criteria complete just because a partial PR merged.
