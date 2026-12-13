---
name: genesee-careers-maintenance
description: Maintain Genesee Learning Lab Careers by checking existing vacancies, finding eligible new jobs, publishing reviewed changes and confirming the public feed.
---
# Genesee Careers Maintenance

Use the same procedure for scheduled and manual maintenance. The authoritative policy is careers/OPERATING-POLICY.md; read it on every run. This skill does not grant production write authority.

## 1. Verify
Read jobs.json, source-review.json, the current checkpoint and policy. Check scheduler overlap and acquire the existing authorized writer guard before any production write. Otherwise operate read-only. Review all existing vacancies, earliest deadline and oldest successful check first. Work in batches of 15–20 and persist reviewed outcomes under the authorized writer. Confirm exact posting, worksite, requirements, application route and deadline. Access errors are pending, not closure or verification. Preserve successful dates on uncertainty. Retain previously eligible pending jobs under current visibility policy.

## 2. Clean up
Remove or archive only confirmed closures, invalid listings or expired employer deadlines. Keep a dated reason and evidence. Do not remove a job just because a search result disappeared.

## 3. Discover
Use the live source roster and Detroit Monday–Sunday week. Each day attempt ceil(unattempted weekly sources / days remaining including today). Prioritize missed and never searched sources; repeat only documented blockers or specific time-sensitive leads. Sunday also discover credible new sources within 30 miles straight-line of downtown Flint, corroborating local worksite and official hiring URL. Deduplicate sources. Record complete, partial and blocked inventories separately.
Prioritize Genesee County and graduating seniors; reserve at least half of available discovery effort for accessible first jobs. Include IT, cybersecurity, programming, AI, data, robotics, automation, manufacturing and engineering technology, CAD, electronics, technical support, junior web/front-end, WordPress/CMS, web content, SEO, email marketing, ecommerce, digital content and campaign analytics. Include paid internships, apprenticeships and training. Exclude generic sales, brand ambassadors and unverifiable postings. Apply live geographic and experience gates; distinguish graduate-accessible, college-only and experienced alumni jobs. Never infer eligibility. Hold leads lacking a truthful public category.
Confirm exact job and application route, qualifications, deadline and duplicates before adding. Do not delay supported changes for unrelated blocked sources.

## 4. Publish
Use one authorized writer, fresh file SHA preconditions and existing validation. Keep exact reviewed record preconditions. Commit supported changes only; preserve untouched records. Do not enable competing schedules or bypass live policy. Release the lease safely or follow the policy's authorized transfer. In staging, use fixtures or isolated copies only.

## 5. Confirm
Read committed data and independently compare the actual public feed with the intended committed payload. A successful scheduler or commit is not publication proof. Record attempted, reverified, pending, closed, added, source coverage and public verification separately. Report unfinished IDs and source names, and actual blockers. Claim daily completion only when all live policy completion conditions hold.

## Acceptance
Before replacing production, demonstrate a read-only real-board baseline, exact record validation, pending-date preservation, closure handling, duplicate prevention, weekly rotation, interruption recovery, exclusive writer protection and actual publication rehearsal. Obtain explicit cutover approval. No new schedules.
