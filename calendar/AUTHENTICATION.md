# Authentication boundary

The default operator uses the connected Google account for authenticated exports, private archive uploads and revision-guarded history writes. The CLI consumes only local files and public HTTPS responses. It never needs a pasted token. The private checkpoint excludes the master, history and credential files.

For standalone input reads, --google uses an explicitly configured GOOGLE_APPLICATION_CREDENTIALS file with Sheets and Docs read-only scopes. Use an operator-controlled identity with viewer access. No metadata discovery. The standalone option still needs the authenticated Drive export and checkpoint handoff documented in README.md. It does not authorize unattended publication. Do not enable a production schedule until the intended runtime can authenticate, restore, archive, review and persist end to end.
