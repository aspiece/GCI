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

## 2026-12-15 development collector and recovery

The interactive workspace could clone https://github.com/aspiece/GCI.git and fetch Git revisions. The GitHub connector returned a temporary artifact download URL. Use it privately and check GitHub's artifact digest before trusting any member. The CLI lacked login and the connector lacked dispatch. A temporary development push filter with separate concurrency started the existing read-only workflow. Commit 10ca7b6853f9d3b20fc2ee5822829ee251fb31f9 restored the exact original workflow blob. Prefer a manual dispatch when available. No production change or additional schedule.

- Successful Actions run 49632895579, development SHA 9fae577deaedd076a4652b494b5461d8205b5be9. Artifact 16923697418, SHA-256 64cb086d0de5b795091f82ca23e72fa061f70ae7bedb652d12960d595d519b1b.
- Frozen main a3d41dc9023093632520d5d639b24420a048b7fa. All eight snapshot files matched both revisions byte for byte. The plan covered 91 vacancies and 28 rotation sources. Evidence contained 91 posting, 69 inventory and 44 rendered records. These are retrieval attempts only.
- Independent public readback at 2026-12-15T14:54:35-05:00 matched the unchanged main board digest eaa4e6c2bb8b8438487581885c9b0bda3d17fdf281ffc03b1de12741b08c7bfe. Main remained at the frozen SHA after collection.
- Rejected an older artifact without a snapshot, a wrong archive digest, a wrong Detroit day, a changed vacancy hash even with a recomputed ZIP digest, and a live board conflict.
- The isolated rehearsal saved the initial journal and six interim journals as local Git commits. It discarded staging between batches, restored decisions from each commit and checked the exact remaining plan. Seven batches of 17 synthetic pending/blocked decisions exercised all 119 tasks. The three-file manifest, committed bytes, audit, awaiting_readback state and loopback HTTP digest passed. No mock data left the temporary repository.
- This validates the development collector and interactive recovery path. Scheduled reviewer execution, production checkpoint writes and post-change Pages verification remain separate. The noon scheduler record still ended with no December 15 production checkpoint. Preserve the existing writer and slots. Never use the rehearsal to mark a real day complete.

### Repeat on a fresh artifact

From the repo root, fetch both Git objects. Confirm the successful workflow, branch, run SHA, artifact name and digest from GitHub. Use a trusted frozen main revision. The verifier requires today's Detroit plan, matching input bytes at both revisions and exact record coverage. Reconcile changed inputs separately. Never substitute the collector SHA for a different production base.

```sh
python careers/verify_snapshot.py "$ZIP" "$GITHUB_DIGEST" "$RUN_SHA" "$BASE_SHA"
```

For the full isolated exercise use the following command alone. It includes verification, uses Python and Node, and creates a disposable Git repository without a remote.

```sh
python careers/rehearse_snapshot.py "$ZIP" "$GITHUB_DIGEST" "$RUN_SHA" "$BASE_SHA"
```
