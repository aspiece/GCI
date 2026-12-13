# Careers staging reliability journal

## 2026-12-13

- [45e8b67](https://github.com/aspiece/GCI/commit/45e8b6775a3829b77f7ddf746b096d2b2b263598): stage same-day resume, match the exact board and batch plan, reuse only positive collection evidence, keep deferred or blocked work pending. Regression [49104881366](https://github.com/aspiece/GCI/actions/runs/49104881366) and clean shadow [49104881439](https://github.com/aspiece/GCI/actions/runs/49104881439) passed. The clean run alone is not evidence of interruption recovery.
- [1de3836](https://github.com/aspiece/GCI/commit/1de3836fc8a40e237162f27d2d6e225bf83d0f50): intentionally stop after the first usable checkpoint in shadow run [49104948966](https://github.com/aspiece/GCI/actions/runs/49104948966). Expect the named rehearsal step to report exit 42, not an unexplained failure.
- The next ordinary staging push adds a per-batch receipt. Verify it cites the interrupted producer, has disjoint reuse and request IDs, and collected still-pending work. The test cannot authorize publication. Vacancy qualification review, core-source completeness, production writer integration and live acceptance remain separate gates.
