---
name: regress
description: Run QA on a jamSessionManager change and record reproducible test and acceptance evidence. Use for regression checks and live flow verification.
---

Resolve the issue from the request or `issue-N/slug` branch. Locate its brief using `node scripts/workflow.mjs brief N`. Without a brief, use the stated scope and report standalone results.

For a brief, capture `node scripts/workflow.mjs id N`. A prior matching PASS can be reused during delivery if the environment and requirements are unchanged. Always run fresh checks when requested or after a failure.

Dispatch the `qa-tester` agent with the checkout, relevant acceptance criteria, delivery contract and baseline. Require observed outcomes for affected flows. A missing package script is not proof of a passing test. Report what ran, any failed or skipped checks, baseline differences and missing coverage.

For an unchanged ID append `## QA @ID` with the actual ID, timestamp, evidence and the agent's final line `VERDICT: PASS` or `VERDICT: FAIL`. Use a separate `## Log` heading for later notes. Discard stale results if files changed. Leave fixes to the implementer.
