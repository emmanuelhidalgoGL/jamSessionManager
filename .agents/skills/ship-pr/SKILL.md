---
name: ship-pr
description: Verify a jamSessionManager issue branch and prepare a scoped commit or requested pull request. Use when the user asks to deliver a reviewed issue.
---

Resolve the issue number N and intended delivery scope. Honor `--no-pr` as local only. Check the live issue against the brief. Refresh changed requirements using `$ticket`. Inspect the actual status, index and branch for unrelated work.

1. Run applicable project checks again. Use `node scripts/workflow.mjs verify N` to check the current brief and tree. Run `$challenge` and `$regress` for missing or stale evidence. Address failures before delivery and repeat verification after edits.
2. If a commit is requested, use a dedicated `issue-N/slug` branch. Preserve unrelated staged work. Stage explicit issue paths only. Check the staged diff, confirm it contains the full reviewed change and re-run verify. The ID covers the whole worktree, so reconcile unrelated or unstaged files separately before claiming the commit matches. Commit with a short summary referencing #N. Report the SHA.
3. Push or create a PR only when requested and within the authorized scope. Verify the target repository, base branch and remote first. An empty remote needs a base branch before a PR can target it. Include issue link, acceptance evidence, test results and remaining limitations. Avoid duplicate PRs. Leave merging outside this workflow.

Record local or published results under `## Log` in the brief. Surface any missing prerequisite without claiming success.
