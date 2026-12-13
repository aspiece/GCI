# Careers maintenance

The [operating policy](OPERATING-POLICY.md) is authoritative. There is only one scheduled production writer.

| Process | Detroit time | Role |
|---|---|---|
| Evidence collector | 9:15 a.m. | Read-only evidence for existing vacancies. A collected response is not a verified job. |
| [Local Technology Job Board](https://chatgpt.com/scheduled/automation/6b0b1a0cb5bc8191a2b3ba2f91321de5) | 10 a.m.; guarded noon recovery if needed | Checks every listed vacancy, removes confirmed closures/expiry, finds and publishes verified openings. Known sources are searched once in a Monday–Sunday rotation; Sunday adds new-source discovery within 30 miles of Flint. |
| [Careers supervision](https://chatgpt.com/scheduled/automation/6b187267a0e081918313f156ff5f8c35) | 1 p.m. | Read-only check of the actual checkpoint, commits and public feed; Monday summary. |
| [Reliability engineering](https://chatgpt.com/scheduled/automation/Automation_bef5971a6c4c81919b57785453abd9ea) | Temporary hourly staging | Development only; no production publication or extra maintenance run. Keep until cutover and production verification are complete. |

## Active work versus historical trials

- `careers-publication-rebuild` is the active engineering branch. It has diverged from main; do not merge it wholesale.
- `careers-single-writer-acceptance` and `careers-maintenance-diagnostic` are evidence, not deployment branches. See the [interrupted and resumed run](https://github.com/aspiece/GCI/actions/runs/49105182291) and [isolated guarded-publisher replay](https://github.com/aspiece/GCI/actions/runs/49145403649).
- [PR #67](https://github.com/aspiece/GCI/pull/67) is superseded by [the deployed safeguard, PR #70](https://github.com/aspiece/GCI/pull/70). Old UX and evidence branches are retained for reference, not additional publishers or schedules.
- Finished one-time trial tasks and the paused staging check do not run maintenance. Do not re-enable them to recover production.

## What counts as fixed

A scheduled run must actually perform its checks, persist the source/vacancy outcomes, validate the result, and prove the live feed matches the commit (or verified unchanged data). A green scheduler badge is not enough. After an approved replacement cutover, verify two consecutive scheduled production runs before retiring temporary engineering. An inconclusive employer check is not closure; do not remove a listing merely because it is overdue for a recheck.
