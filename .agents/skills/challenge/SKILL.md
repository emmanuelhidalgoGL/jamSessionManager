---
name: challenge
description: Review the current jamSessionManager diff for acceptance gaps, rotation errors and lifecycle bugs. Use for an independent static challenge.
---

Resolve N from the request or an `issue-N/slug` branch. Use `node scripts/workflow.mjs brief N` to locate the brief. If there is no brief, review the supplied scope or live issue and label the result standalone. Do not fabricate evidence or change application code.

For a brief, capture `node scripts/workflow.mjs id N`. Reuse the latest matching Challenge only when the scope is current and the user did not ask for a fresh review.

Dispatch a fresh `devils-advocate` agent with the checkout, comparison base, criteria, map and delivery contract. Omit the implementation narrative and prior verdicts. Use the base returned by `node scripts/workflow.mjs base N`. For `initial`, include all candidate files. During a batch, use the coordinator’s absolute helper path and append `--batch PLAN` to every helper command, including base selection.

Report findings, acceptance coverage and the smallest fixes. If the ID is unchanged, append `## Challenge @ID` with the actual ID, timestamp, findings and the independent reviewer's final line `VERDICT: CLEAR` or `VERDICT: BLOCKED`. Put any subsequent log entries under a new `## Log` heading. If the ID changed, review the new files before recording a verdict.
