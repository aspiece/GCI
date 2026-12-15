# Maintenance lessons

## 2026-12-15 (Detroit)

- Scheduler history: `get` returned 404; `peek` with the existing task ID and recent runs returned history. Both daily slots exited without a dated checkpoint (31 and 19 seconds). Scheduler completion is not operational completion. Check overlap excluding the current invocation and publication workflows before writes.
- Collector discovery: current main SHA a3d41dc9023093632520d5d639b24420a048b7fa returned no scheduled runs. Searching recent commit SHAs found the successful scheduled collector on afe199d047c81265bd985c6844c702408a7f45c9, run 49562343212, artifact 16892051537. Search recent main ancestry when current head misses; filter by workflow, scheduled event, Detroit date and evidence hashes. Do not accept retrieval signals as vacancy verification.
- Artifact handoff: connector download produced a local ZIP; Python opened plan.json, rendered.json, postings.json and inventories.json. SHA-256 cb12d3cfe62294168b73cb132d61691146a221ba853cd3547fcfbcb04c94e40c matched GitHub. Plan date 2026-12-15. Current and collector board and roster differ; do not reuse mismatched evidence without policy-compliant reconciliation or fresh research.
- Runtime: interactive Python 3.13.5 and Node 22.16.0 verified. Direct git ls-remote failed DNS resolution. Connector file reads work, but transferring exact repository bytes into Python and executing the full engine in the scheduled environment remain unproven. Do not assume interactive runtime availability implies scheduled runtime availability.
- Required regression gates: locate an earlier-head scheduled artifact; reject wrong date/hash; initialize and persist dated checkpoint before broad research; resume exact frozen base; validate manifest; independently verify public digest. These gates are proposed, not yet all implemented or passed.

Preserve the existing single authorized writer, 10 AM Detroit and one noon recovery. No extra writer, lease or legacy guard. This development-branch note is not a production policy change or a completed maintenance run.

## Snapshot packaging regression

Development commit 4a03cb8d313f643783e476807a55dfa521418465 adds exact input packaging to the existing read-only collector. Executed the packaging shell commands locally against a temporary Git fixture: all eight required files passed SHA-256 validation; modifying jobs.json caused verification to fail as expected. This tests packaging only, not the production engine or scheduled runtime. GitHub workflow lookup for the development commit returned no runs. A real collector artifact and exact current production baseline are still required before deployment can be called verified.
