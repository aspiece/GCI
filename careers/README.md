# Genesee Learning Lab Careers — development and release guide

A lightweight, framework-free public job board for graduating seniors and alumni. No account, backend, tracking or paid infrastructure is required. The board is served from GitHub Pages; the scheduled automation maintains only job data and source-review records under OPERATING-POLICY.md.

## Source organization

- `../careers.html`: semantic page markup, controls, CSP and ordered deferred scripts.
- `../styles.css`: shared Genesee Learning Lab site styling.
- `careers.css`: Careers-specific style layers (kept in their original cascade) and pagination.
- `validation.js`: schema, approved host registry, canonical URL validation, stable IDs and Detroit-time lifecycle calculations. Shared by publication workflow and browser.
- `search.js`: pure search/filter/sort, memoized per-record search index, certification aliases and pagination.
- `render.js`: accessible card creation and keyed DOM reconciliation. Reuses unchanged cards, retains expanded details and updates saved state without a complete list rebuild.
- `storage.js`: device-local saved-job persistence; same storage key and IDs as earlier releases.
- `sharing.js`: public individual job URLs and weekly digest.
- `app.js`: coordinates controls, refresh, focus, announcements, local state and errors.
- `../careers-sw.js`: versioned offline shell, never caches jobs.json.
- `jobs.json`, `source-review.json`: published jobs and operating evidence. Never place personal data here.
- `OPERATING-POLICY.md`: authoritative daily search and publication process.
- `../ACCESSIBILITY.md`: accessibility standard and manual test checklist.

Keep these plain scripts ordered validation, search, render, storage, sharing, app. Do not introduce a framework or external production dependency without a demonstrated need. Retain the same permanent job IDs and existing share links; validate every change to data.

## Performance behavior

Search input is debounced 140 ms; Enter and other controls apply immediately. Search text, job signatures and deadline conversions are reused. The Michigan calendar date is calculated once for each filter/validation pass. Only 40 matching cards are displayed per page; total counts and digest include all matching/current jobs as appropriate. Keyed reconciliation avoids rebuilding unchanged cards. The weekly digest updates when its input changes and does not overwrite a focused text field. Visible tabs check expiration every 30 seconds and fetch fresh data every five minutes; hidden tabs skip periodic work. Recheck freshness immediately on returning and fetch if due; retry on reconnect. Identical payloads skip repeat validation. The offline shell is installed as one snapshot; live job data is network-only.

## Local checks

From the repository root, with Node.js 22 or later:

```sh
node --test tests/careers-quality.mjs
npm install --no-save --package-lock=false playwright @axe-core/playwright
npx playwright install chromium
node --test tests/careers-accessibility.mjs
```

The first suite is dependency-free and uses the native URL parser. Browser tests use local synthetic fixtures and fixed dates (they never publish jobs or submit applications). Run both suites before release. When adding or removing a shell asset, update the test server allowlist, service-worker SHELL and cache version together; preserve old job IDs and never cache jobs.json. Review actual browser console/network output and verify the deployed page, including offline reload, reconnect and update from an earlier shell. If a browser suite is unavailable, document the blocker rather than claiming a pass.

## Quality targets (not measured scores)

Lighthouse performance >=90, LCP <=2.5 s, INP <=200 ms, CLS <=0.1, no runtime errors and no unnecessary third-party production dependencies. Use a real mobile browser and representative low-speed network; field Web Vitals, if available, are distinct from lab results. Avoid adding tracking to obtain metrics. Use synthetic 27/100/300/1000-job workloads and record timing as diagnostic rather than a brittle CI threshold. Preserve WCAG 2.2 AA targets, security policy, data accuracy and privacy. A successful unit suite does not certify browser accessibility, external ATS security or live site performance.
