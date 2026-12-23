---
name: autopilot
description: Take one jamSessionManager issue through planning, implementation, independent review and QA. Use when asked for the complete issue workflow.
---

1. Run `$ticket N` and confirm the needed dependencies exist. Use the user's decisions and the architect's recommendations for routine choices. Surface unresolved product decisions that materially affect the result. Record the decision and risk in the brief.
2. Implement only the agreed issue. If delivering a branch, use `issue-N/slug`. Write focused tests with the logic they cover. For rotation and timer work include the relevant tests from issue #6 alongside #3 and #4.
3. Run `$challenge N`. Fix confirmed blockers with a regression case, then repeat on the new ID. After two unsuccessful correction rounds, reassess the plan and report the unresolved evidence instead of continuing the same loop.
4. Run `$regress N`. On a demonstrated failure make a targeted correction, then repeat both independent checks. If still failing, report the exact unresolved behavior and log it. Never report stale results as passing.
5. Run `node scripts/workflow.mjs verify N`. Invoke `$ship-pr N` only for the delivery actions requested. Otherwise leave the verified changes local and uncommitted. In batch work return the result to the coordinator.

Use `## Log` for dated outcomes. Summarize criteria satisfied, checks run, remaining risks and any actual commit or PR.
