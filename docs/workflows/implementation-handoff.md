# Implementation handoff and report template

Copy these blocks when implementation is requested. [AGENTS.md](../../AGENTS.md#implementation-start) governs when they are required, who implements, how model and effort are chosen, and Git authority; this template grants none. In `Readiness`, the coordinator records the Issue status and open decisions found in the existing D11 check. Fill every field, writing `None` where nothing applies, and link sources instead of copying them.

## Handoff

```markdown
- Issue / increment:
- Verified baseline SHA:
- Readiness:
- Delta:
- Constraints:
- Authorized documentation:
- Delivery mode:
- Branch and reason:
- Git responsibilities:
- Impact:
- Mechanism:
- Model, effort and reason:
- Test strategy:
- Full regression:
- Stop conditions:
- Suggested commit: `type(scope): description` + `Ref: #N`
```

## Report

```markdown
- Changed files (paste `git status --short` output):
- Branch used and reason:
- Model and effort actually used (or not verifiable):
- Checks and results (on the final state; state any not re-run after the last edit):
- Review (who reviewed the diff, not the implementer, and the result):
- Dependency changes:
- Assumptions:
- Open questions:
- Suggested commit: `type(scope): description` + `Ref: #N`
- Suggested commands (not run by the implementation agent): `git add <exact paths from git status --short>` and `git commit -m "type(scope): description" -m "Ref: #N"`
```
