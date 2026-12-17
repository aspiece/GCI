---
name: genesee-careers-maintenance
description: Maintain Genesee Learning Lab Careers by checking existing vacancies, finding eligible new jobs, publishing reviewed changes and confirming the public feed.
---
# Genesee Careers Maintenance

Use the same procedure for scheduled and manual maintenance. The authoritative policy is careers/OPERATING-POLICY.md; read it on every run. Only the existing authorized task or an explicitly authorized manual recovery may publish. Use the execution procedure below for all five steps.

## 1. Verify
Read jobs.json, source-review.json, the current checkpoint and policy. Check scheduler and publication workflow overlap before writing; stop if another writer is active or status is unknown. Resume the dated checkpoint using its current SHA. No custom lease or token is required. Review all existing vacancies, earliest deadline and oldest successful check first. Work in batches of 15–20 and persist reviewed outcomes under the authorized writer. Confirm exact posting, worksite, requirements, application route and deadline. Access errors are pending, not closure or verification. Preserve successful dates on uncertainty. Retain previously eligible pending jobs under current visibility policy.

On restart, reload the dated plan and saved batches before calculating any new work. Reuse an outcome only for the same day and unchanged source or vacancy, including its URL and reviewed fields. Skip completed steps, retry interrupted steps and reconcile changed records. In staging save only isolated evidence and datasets. Never claim a production slot.

## 2. Clean up
Remove or archive only confirmed closures, invalid listings or expired employer deadlines. Keep a dated reason and evidence. Do not remove a job just because a search result disappeared.

## 3. Discover
Use the live source roster and Detroit Monday–Sunday week. Each day attempt ceil(unattempted weekly sources / days remaining including today). Prioritize missed and never searched sources; repeat only documented blockers or specific time-sensitive leads. Sunday also discover credible new sources within 30 miles straight-line of downtown Flint, corroborating local worksite and official hiring URL. Deduplicate sources. Record complete, partial and blocked inventories separately.
For each assigned employer use these three steps, saving results in batches of 15–20:
1. Follow the employer's official careers link through to the actual openings. Search for the official portal if missing. Check local filters and pages. A contact page, an old single posting or a login screen is not an inventory.
2. For local school districts, ISDs, RESAs and authorized school employment consortiums, use only official district or authorized hiring portal inventories; skip third-party discovery steps. For other employers, search Indeed and LinkedIn separately for that employer and relevant locations. Use employer-specific job detail pages to verify candidates.
3. For non-school sources only, search the wider web by employer, local worksite and relevant job families, including training and first jobs. Resolve directory entries to named employers where possible. Keep unresolved groups explicit.

Record the source, queries or URLs, outcome of each step, candidate links, exclusions and outstanding work. A failed route must not stop later steps. Empty search results alone never establish no vacancies. Deduplicate before opening individual leads. Count full inventory only with evidence of all relevant pages and filters. Keep partial and blocked sources on the retry list.
Prioritize Genesee County and graduating seniors; reserve at least half of available discovery effort for accessible first jobs. Include IT, cybersecurity, programming, AI, data, robotics, automation, manufacturing and engineering technology, CAD, electronics, technical support, junior web/front-end, WordPress/CMS, web content, SEO, email marketing, ecommerce, digital content and campaign analytics. Include paid internships, apprenticeships and training. Exclude generic sales, brand ambassadors and unverifiable postings. Apply live geographic and experience gates; distinguish graduate-accessible, college-only and experienced alumni jobs. Never infer eligibility. Hold leads lacking a truthful public category.
Confirm exact job and application route, qualifications, deadline and duplicates before adding. Do not delay supported changes for unrelated blocked sources.

## 4. Publish
Use one authorized writer, fresh file SHA preconditions and existing validation. Keep exact reviewed record preconditions. Commit supported changes only; preserve untouched records. Do not enable competing schedules or bypass live policy. On conflicts re-fetch, reconcile exact reviewed records and validate; stop if unsafe. Publish directly, never invoke the legacy lease handoff. In staging, use fixtures or isolated copies only.

## 5. Confirm
Read committed data and independently compare the actual public feed with the intended committed payload. A successful scheduler or commit is not publication proof. Record attempted, reverified, pending, closed, added, source coverage and public verification separately. Report unfinished IDs and source names, and actual blockers. Report daily execution, inventory coverage and publication separately. A pending vacancy or inaccessible employer may count as attempted when all applicable checks, including fallback attempts, evidence and follow-up are recorded. Missing steps or unreviewed candidate queues must be disclosed. Never promote an attempt to a successful verification. Claim production completion only when all live policy conditions hold. In staging compare the served isolated feed to the committed fixture and leave production publication unclaimed.

## Execution procedure

Use aspiece/GCI main. Record the current Detroit date, task slot, GitHub head and blob SHAs. Inspect this task's run history and publication workflows for overlap. Exclude this invocation and read-only checks. At noon skip a completed day or an already attempted noon retry. Preserve the same scheduled task and slots.

Use a working copy of the current Python files in careers/. Keep separate baseline, live and proposed directories, each with jobs.json, source-review.json, maintenance-checkpoint.json and validation.js. Baseline is the start-of-day main commit recorded as baseCommit. Retrieve the latest live files again before each write. Current scripts and the policy always come from main.

- On a new day run `python careers/maintenance.py plan --root baseline` and `python careers/maintenance.py init --root baseline --commit FULL_BASE_SHA > decisions.json`. Populate summary with the slot, start time, source coverage, counts, exceptions and blockers as work proceeds. Set retryUsed for noon. Save observedAt values with timezone offsets.
- Look up the read-only careers-maintenance-evidence artifact on today's scheduled collector commit (event schedule). Confirm its date and plan board/roster hashes. Use postings.json, inventories.json and rendered.json only for records with matching hashes and same-day observations. If unavailable, use the same public routes directly. To resume a partial collector, restore its evidence/ files and run `python careers/collect.py` with current data under careers/ and Playwright Chromium available. Never reuse a prior day as new proof.
- On recovery with publication.status staged, restore the checkpoint's decisions object as decisions.json. Rebuild against its original baseline. If publication is awaiting_readback, compare the actual live board with publication.digest and go directly to confirmation when matched. Keep completed work. If the public feed differs, retry readback after Pages deployment. If production changed, reconcile before writing.

### Decision format

Use the init output. Key jobs by permanent ID. Include before from the init before map for every existing record, observedAt, outcome, reason and evidenceUrl. Record alternative searches and blocked attempts in the same object. Keep source excerpts short. Do not submit applications.

- pending requires followUp. No field changes or successful date refresh.
- reverified requires applicationEvidence, qualification and deadline (describe absence if none) and the exact final posting URL as evidenceUrl. Include changes only for evidence-backed field corrections. Preserve the ID and original added date.
- removed_confirmed, removed_expired or removed_invalid requires explicit closureEvidence with source, reason and date.
- added requires a complete new record plus the same evidence as a renewal. Use hosts keyed by employer only for a newly corroborated domain, with host, official corroboration URL and reason. For new sources include full roster entries in newSources with documented geography and official URL.

Key sources by exact name. Each needs before from sourceBefore, observedAt, notes, outcome (complete, partial or blocked), follow-up and routes. For school sources only the official route is required; for other employers each route named official, indeed, linkedin and web is required. Each required route needs target (URL or exact search), outcome (complete, partial, blocked or no match returned) and results or reason. Include inventoryEvidence for complete reviews. Record leads, decisions and exclusions. Keep unreviewed as a list until every candidate has a decision, including explicit holds for inaccessible applications. Sunday requires sundayResearch with new-source results and distance evidence.

### Checkpoint, publish and confirm

After each batch run `python careers/maintenance.py stage --base baseline --root proposed --input decisions.json`. Its output lists remaining tasks. Save only proposed/maintenance-checkpoint.json for partial work, conditional on the current SHA. If interrupted after the final batch, restore decisions and restage. If any independent eligible changes need immediate publication, follow the policy's direct publication checks, preserve unfinished IDs, and reconcile the journal against that commit before resuming.

Run `python careers/maintenance.py manifest --base baseline --root proposed --live live > publication.json`. Read report and use exactly tree_elements with the GitHub create_tree connector on the checked live head. Commit with that same parent. Recheck overlap and head, then update main with expected_sha and force false. On conflict, read fresh files and reconcile. Do not commit temporary inputs or artifacts.

Fetch the committed files and compare them to the manifest. Run `python careers/maintenance.py audit --base baseline --root committed`. Confirm the public feed using the successful Careers daily health check log for that exact push SHA, including matching public and committed digests, or `python careers/maintenance.py readback --root committed`. Retry deployment delay without repeating reviews. For a no-change feed compare the public and committed data directly. Record the verified commit, digest, observed time and run ID, update latestScheduledRun in source-review.json, and mark execution.status complete only after all checks. Set execution.publicationVerified true and publication to public_matches_commit or no_change_verified. Preserve all outstanding inventory and vacancy follow-ups. Record any incomplete day honestly. Never start another writer.
