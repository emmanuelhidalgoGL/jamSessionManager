---
name: ticket
description: Plan a jamSessionManager GitHub issue and prepare its shared brief. Use for issue planning or as the planning step of autopilot.
---

Accept a number, #number or matching GitHub issue URL. Resolve it to a positive integer N. Read the live issue and relevant clarifications. If the issue is unclear, resolve it before preparing the plan. Do not start implementation or publish anything.

1. Run `node scripts/workflow.mjs brief N` from the checkout. Use the returned path. On refresh preserve decisions and prior evidence.
2. Dispatch the `explorer` agent with the issue criteria and checkout. Inspect the key paths it identifies. Distinguish missing prerequisites from work this issue owns.
3. Draft the brief below. Dispatch the `architect` agent with the brief path. Incorporate the delivery contract, resolve supported objections and flag outstanding choices with recommendations.
4. Present the plan, dependencies, risks and brief path. For a standalone request stop here. Under `$autopilot`, return control to that workflow.

Keep the following outline. Use the real issue title, URL, update time and criteria. Put changing status, timestamps of runs and review results below the evidence heading so they do not invalidate the scope.

```markdown
# Issue N — title
## Acceptance criteria
## Dependencies and risks
## Map
### Files to touch
## Plan
## Delivery contract
## Open questions and decisions
## Evidence
## Log
```
