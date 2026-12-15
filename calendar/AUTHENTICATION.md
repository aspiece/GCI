# Live integration gate
The existing ChatGPT Monday automation remains the production maintainer.
GitHub CI currently tests offline fixtures only.
For standalone execution, configure Google Application Default Credentials using a dedicated identity, preferably workload identity federation rather than a long-lived key. Enable Sheets, Docs and Drive APIs. Grant viewer access to the master spreadsheet, and editor access only to the existing history document and designated archive folder. Do not grant spreadsheet edit access to the scheduled identity.
Run python calendar/scripts/preflight.py in the intended runtime. Do not enable scheduled writes until archive deduplication, durable state, live roster mapping, visual review and complete operational coverage have been validated. Never store credentials or private spreadsheet contents in this public repository.
