# Authentication boundary

The default operator uses the connected Google account for authenticated exports, private archive uploads and revision-guarded history writes. The CLI consumes only local files and public HTTPS responses. It never needs a pasted token. The private checkpoint excludes the master, history and credential files.

For standalone input reads, --google uses an explicitly configured GOOGLE_APPLICATION_CREDENTIALS file with Sheets and Docs read-only scopes. Use an operator-controlled identity with viewer access. No metadata discovery. The standalone option still needs the authenticated Drive export and checkpoint handoff documented in README.md. It does not authorize unattended publication. Do not enable a production schedule until the intended runtime can authenticate, restore, archive, review and persist end to end.

## Standalone shadow runner

For an operator-managed runtime, use a dedicated Google identity with viewer access to the master and collected sources, plus edit access to the history and archive folder only. The Drive scope can write any editable file available to that identity. Do not use a general personal account. Prefer workload federation with a file-sourced token. Set GOOGLE_APPLICATION_CREDENTIALS to a trusted runtime configuration outside Git. The connected ChatGPT account does not transfer credentials to Python.

Run python calendar/scripts/connected.py PRIVATE_DIRECTORY --project-folder PROJECT_FOLDER_ID. The parent must match the history document's parent. The runner restores the latest private bundle, exports collected documents, retrieves public links, saves per-source local progress, verifies remote uploads, then appends a revision-guarded pointer. Use a fresh private directory after a conflicting remote update. Use a single writer. Exit 2 preserves review work. A successful test with simulated services does not establish that the live identity has access.

Use archive-years.json to map reviewed SHA-256 fingerprints to school years before automatic original uploads. Unknown documents stay in the private review queue. The operator must confirm evidence, year, school applicability and any new links. Do not enable this runner on a schedule until authenticated live readback and recovery have been tested.
