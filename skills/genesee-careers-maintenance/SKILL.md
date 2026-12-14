---
name: genesee-careers-maintenance
description: Maintain Genesee Learning Lab Careers by checking existing vacancies, finding eligible new jobs, publishing reviewed changes and confirming the public feed.
---
# Genesee Careers Maintenance

Use the same procedure for scheduled and manual maintenance. The authoritative policy is careers/OPERATING-POLICY.md; read it on every run. This skill does not grant production write authority.

## 1. Verify
Read jobs.json, source-review.json, the current checkpoint and policy. Check scheduler and publication workflow overlap before writing; stop if another writer is active or status is unknown. Resume the dated checkpoint using its current SHA. No custom lease or token is required. Review all existing vacancies, earliest deadline and oldest successful check first. Work in batches of 15–20 and persist reviewed outcomes under the authorized writer. Confirm exact posting, worksite, requirements, application route and deadline. Access errors are pending, not closure or verification. Preserve successful dates on uncertainty. Retain previously eligible pending jobs under current visibility policy.

On restart, reload the dated plan and saved batches before calculating any new work. Reuse an outcome only for the same day and unchanged source or vacancy, including its URL and reviewed fields. Skip completed steps, retry interrupted steps and reconcile changed records. In staging save only isolated evidence and datasets. Never claim a production slot.

## 2. Clean up
Remove or archive only confirmed closures, invalid listings or expired employer deadlines. Keep a dated reason and evidence. Do not remove a job just because a search result disappeared.

## 3. Discover
Use the live source roster and Detroit Monday–Sunday week. Each day attempt ceil(unattempted weekly sources / days remaining including today). Prioritize missed and never searched sources; repeat only documented blockers or specific time-sensitive leads. Sunday also discover credible new sources within 30 miles straight-line of downtown Flint, corroborating local worksite and official hiring URL. Deduplicate sources. Record complete, partial and blocked inventories separately.
For each assigned employer use these three steps, saving results in batches of 15–20:
1. Follow the employer's official careers link through to the actual openings. Search for the official portal if missing. Check local filters and pages. A contact page, an old single posting or a login screen is not an inventory.
2. Search Indeed and LinkedIn separately for that employer and relevant locations. Use employer-specific job detail pages to verify candidates.
3. Search the wider web by employer, local worksite and relevant job families, including training and first jobs. Resolve directory entries to named employers where possible. Keep unresolved groups explicit.

Record the source, queries or URLs, outcome of each step, candidate links, exclusions and outstanding work. A failed route must not stop later steps. Empty search results alone never establish no vacancies. Deduplicate before opening individual leads. Count full inventory only with evidence of all relevant pages and filters. Keep partial and blocked sources on the retry list.
Prioritize Genesee County and graduating seniors; reserve at least half of available discovery effort for accessible first jobs. Include IT, cybersecurity, programming, AI, data, robotics, automation, manufacturing and engineering technology, CAD, electronics, technical support, junior web/front-end, WordPress/CMS, web content, SEO, email marketing, ecommerce, digital content and campaign analytics. Include paid internships, apprenticeships and training. Exclude generic sales, brand ambassadors and unverifiable postings. Apply live geographic and experience gates; distinguish graduate-accessible, college-only and experienced alumni jobs. Never infer eligibility. Hold leads lacking a truthful public category.
Confirm exact job and application route, qualifications, deadline and duplicates before adding. Do not delay supported changes for unrelated blocked sources.

## 4. Publish
Use one authorized writer, fresh file SHA preconditions and existing validation. Keep exact reviewed record preconditions. Commit supported changes only; preserve untouched records. Do not enable competing schedules or bypass live policy. On conflicts re-fetch, reconcile exact reviewed records and validate; stop if unsafe. Publish directly, never invoke the legacy lease handoff. In staging, use fixtures or isolated copies only.

## 5. Confirm
Read committed data and independently compare the actual public feed with the intended committed payload. A successful scheduler or commit is not publication proof. Record attempted, reverified, pending, closed, added, source coverage and public verification separately. Report unfinished IDs and source names, and actual blockers. Report daily execution, inventory coverage and publication separately. A pending vacancy or inaccessible employer may count as attempted when all applicable checks, including fallback attempts, evidence and follow-up are recorded. Missing steps or unreviewed candidate queues must be disclosed. Never promote an attempt to a successful verification. Claim production completion only when all live policy conditions hold. In staging compare the served isolated feed to the committed fixture and leave production publication unclaimed.

## Acceptance
Before replacing production, demonstrate a read-only real-board baseline, exact record validation, pending-date preservation, closure handling, duplicate prevention, weekly rotation, interruption recovery, overlap checks and SHA conflict protection and actual publication rehearsal. Obtain explicit cutover approval. No new schedules.
