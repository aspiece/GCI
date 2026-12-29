---
name: genesee-careers-maintenance
description: Maintain Genesee Careers by reviewing and immediately saving small batches.
---
# Review. Save. Repeat.

Use aspiece/GCI main, Detroit dates, and careers/OPERATING-POLICY.md (current eligibility/evidence/data policy). The existing 10 AM/noon task is the single scheduled writer.

1. **Start with jobs, not source history.** Run the single-call startup recipe below before any status output; do not separate retrieval from opening the first due URL. Fetch policy, jobs.json and validation.js. If a code/orchestration tool is available, retain full connector results in its working state and output only counts, blob SHAs, due IDs and the first exact posting; never print all JSON. Screen explicit deadlines immediately. If expired, validate and commit removal now; then log removal evidence in fresh source-review.json. Otherwise immediately open the FIRST ONE exact oldest/due individual posting URL. Do not substitute a general employer search. Determine and save that one outcome with step 2 before opening another posting; then use 2–5 exact due postings per batch. Prioritize imminent deadlines/oldest successful evidence (the earlier of checked and applicationVerified), then oldest lastAttemptedDate with checked/added fallback, then stable ID for remaining ties. Skip today's actual attempts unless new evidence exists. Primary target ceil(active/7); count recorded removals and committed attempts. If today's vacancy target already met, move straight to sources.
2. **Decide and save before more research.** Verify the individual role, employer, location, eligibility and deadline. Current specific official postings suffice; approved third-party needs exact detail and actual job-specific application evidence. Remove confirmed expired/closed/invalid links (one targeted replacement search for a definitely broken link; preserve ID if replaced). Ambiguous access: one reasonable alternate, then record pending with actual attempt date and prior successful dates unchanged. Save the first single completed decision immediately; it is the required first persistence milestone. Never delay saving to finish a batch. Do not report a terminal result before a real action or a concrete, observed blocker. Before each write check no competing writer (exclude only current scheduled invocation), fetch fresh affected file SHA, merge unchanged reviewed records, deduplicate, and for jobs.json use the unchanged validator in code runtime: `new Function("globalThis", validatorSource + "\nreturn globalThis.CareerValidation;")({})`. Run validateBoard(actual now); require fatal=null, zero errors, all rows accepted, and isCurrent on additions/refreshed rows. SHA-conditional GitHub update; verify returned commit and main, repeat validation. Record removal evidence in source-review. If actual blocker, protect affected write and continue other safe work. Repeat until today's vacancy target is saved.
3. **Then sources.** Fetch current source-review.json when starting source work; extract today's committed attempts, source count and due names without printing full history. Target ceil(roster/7), prioritize this week's uncovered and overdue names. Noon derives outstanding counts from actual live row attempt dates and recorded distinct removals, not stale latestScheduledRun; if all work already saved, no duplicate work. Review 2–5 sources at a time; local schools official district/authorized ATS only, others approved routes. One reasonable alternate when blocked, log partial/inaccessible honestly, never label incomplete inventory complete. Compare candidate requisition, URL, employer/title/location to board, immediately publish eligible new individual jobs using step 2. Commit source outcomes per small batch using fresh SHA and overlap check. Sunday discover new employers within 30 miles of Flint and record weekly backlog. Preserve priority for graduating seniors.
4. **Finish only from saved evidence.** Continue until actual committed targets and deadline work are accounted for or a specific actual blocker prevents further progress. Report saved counts, commits, pending and partial coverage. No preliminary report, legacy workflow/lease/artifact/Python/checkpoint, public readback, time gate, waiting for unrelated checks or new task. An incomplete scheduler record is not completion. If partial, save completed work before reporting.

Do not load historical reports or source-review.json during the initial vacancy phase just to plan. No need to write a separate status/checkpoint document. Retain existing policy safeguards, prior successful dates and source histories.

## Single-call startup recipe (tested December 29)

Execute this JavaScript in one orchestration call, not as a plan or printed pseudocode. It reads the live files, screens explicit deadlines, computes the daily queue, and opens the first exact posting (or the next three named source routes if the daily vacancy target is already met) before returning. Retain complete files in working state. For the first actual decision, inspect the returned posting and consult the retained policy's relevant evidence and eligibility sections; a blocked or ambiguous page needs one targeted alternate before recording pending. Save immediately through step 2; then repeat in small batches. The noon read is only to account for today's distinct recorded removals, not to consume historical reports. The recipe does not write or approve evidence automatically. Count newly added vacancies separately from existing-vacancy review attempts; do not reopen either today without fresh evidence.

```javascript
const repo="aspiece/GCI", paths=["careers/jobs.json","careers/validation.js","careers/OPERATING-POLICY.md","skills/genesee-careers-maintenance/SKILL.md"];
const files=await Promise.all(paths.map(path=>tools.mcp__codex_apps__github_fetch_file({repository_full_name:repo,ref:"main",path})));
for(let i=0;i<paths.length;i++){const f=files[i].structuredContent;if(!f?.content||files[i].isError)throw Error("Fetch "+paths[i]+": "+JSON.stringify(files[i]));store(paths[i],f)}
const board=JSON.parse(load(paths[0]).content),v=new Function("globalThis",load(paths[1]).content+"\nreturn globalThis.CareerValidation;")({}),now=new Date(),today=v.localDate(now),target=Math.ceil(board.jobs.length/7);
const deadlineJobs=board.jobs.filter(j=>j.deadline||j.deadlineAt);
const expired=deadlineJobs.filter(j=>(j.deadline&&j.deadline<today)||(j.deadlineAt&&Date.parse(j.deadlineAt)<=now.getTime()));
const tried=new Set(board.jobs.filter(j=>j.lastAttemptedDate===today&&j.added!==today).map(j=>j.id));
let sourceSnapshot=null;
const recoveryHour=Number(new Intl.DateTimeFormat("en-US",{timeZone:"America/Detroit",hour:"numeric",hourCycle:"h23"}).format(now));
if(recoveryHour>=11&&!expired.length){
  const sr=(await tools.mcp__codex_apps__github_fetch_file({repository_full_name:repo,ref:"main",path:"careers/source-review.json"})).structuredContent;
  if(!sr?.content)throw Error("Recovery progress read failed");
  sourceSnapshot=sr; store("careers/source-review.json",sr); const s=JSON.parse(sr.content), live=new Set(board.jobs.map(j=>j.id));
  const add=id=>{if(typeof id==="string"&&!live.has(id))tried.add(id)};
  for(const x of s.independentClosureReviews||[]){if(x.observedAt&&v.localDate(new Date(x.observedAt))===today&&String(x.outcome).startsWith("removed"))add(x.id)}
  for(const x of [s.latestScheduledRun,s.latestManualRecovery,s.previousManualRecovery,s.latestOwnerDirectedReview])if(x?.date===today)for(const id of [...(x.removedIds||[]),...(x.removed||[])])add(id);
}
const attempts=tried.size;
const soon=new Date(Date.parse(today)+7*86400000).toISOString().slice(0,10);
const near=j=>j.deadlineAt&&v.localDate(new Date(j.deadlineAt))<=soon||j.deadline&&j.deadline<=soon?v.deadlineOrder(j):Infinity;
const older=j=>[j.checked,j.applicationVerified].sort()[0];
const last=j=>j.lastAttemptedDate||j.checked||j.added;
const queue=board.jobs.filter(j=>j.lastAttemptedDate!==today&&j.added!==today&&!tried.has(j.id)).sort((a,b)=>(near(a)===near(b)?0:near(a)-near(b))||older(a).localeCompare(older(b))||last(a).localeCompare(last(b))||a.id.localeCompare(b.id));
store("queue",queue);
text({today,target,attempts,active:board.jobs.length,deadlines:deadlineJobs.map(j=>({id:j.id,deadline:j.deadline,deadlineAt:j.deadlineAt})),expired:expired.map(j=>({id:j.id,url:j.url}))});
if(expired.length){text("Save confirmed expirations before any other lookup.");}
else if(attempts>=target){
  let sr=sourceSnapshot;
  if(!sr){const r=await tools.mcp__codex_apps__github_fetch_file({repository_full_name:repo,ref:"main",path:"careers/source-review.json"});sr=r.structuredContent;if(!sr?.content)throw Error("Source review fetch failed: "+JSON.stringify(r));store("careers/source-review.json",sr);}
  const s=JSON.parse(sr.content), sourceTarget=Math.ceil(s.sources.length/7), sourceAttempts=s.sources.filter(x=>x.lastAttemptedDate===today).length;
  const day=new Date(today+"T00:00:00Z"),weekday=day.getUTCDay(),monday=new Date(day.getTime()-((weekday+6)%7)*86400000).toISOString().slice(0,10);
  const uncovered=s.sources.filter(x=>!x.lastAttemptedDate||x.lastAttemptedDate<monday).length;
  const sourceQueue=s.sources.filter(x=>x.lastAttemptedDate!==today).sort((a,b)=>Number((a.lastAttemptedDate||"")>=monday)-Number((b.lastAttemptedDate||"")>=monday)||(a.lastAttemptedDate||"").localeCompare(b.lastAttemptedDate||"")||a.name.localeCompare(b.name));
  store("sourceQueue",sourceQueue);
  text({sourceCount:s.sources.length,sourceTarget,sourceAttempts,uncovered});
  const remaining=Math.max(sourceTarget-sourceAttempts,weekday===0?uncovered:0);
  const batch=sourceQueue.slice(0,Math.min(3,remaining));
  if(batch.length){text(batch.map(x=>({name:x.name,url:x.officialUrl})));const result=await tools.mcp__codex_apps__chat_search_web_run({open:batch.filter(x=>x.officialUrl).map(x=>({ref_id:x.officialUrl})),system2_search_query:batch.filter(x=>!x.officialUrl).map(x=>({q:x.name+" Michigan Flint careers employment technical job openings"})),n_tokens:6000});store("source-evidence",result);text(result.content);}
  else text("Today's source attempt target is saved; check Sunday discovery/weekly backlog if applicable, then report evidence.");
}
else if(queue.length){const first=queue[0];text({id:first.id,title:first.title,employer:first.employer,location:first.location,url:first.url});const result=await tools.mcp__codex_apps__chat_search_web_run({open:[{ref_id:first.url}],n_tokens:4000});store("first-evidence",result);text(result.content);}
else text("No due individual row; reconcile recorded removals and sources.");
```

December 29 engineering finding: the 10 AM task returned a green scheduler record after 17 seconds without an individual review or commit. A direct manual startup-to-exact-posting call returned actual current U-M posting evidence; an immediate SHA-conditional update and immutable/main revalidation accepted all 118 records. The chained startup also returned actual inaccessible/shell outcomes for Amigo and GECS, followed by targeted alternate searches and saved pending decisions. The source branch also selected and opened the next three named sources after 17 existing-vacancy attempts; the immediate source-review commit/readback succeeded. This verifies the connector, validator and both startup paths in an interactive turn, not reliability of the scheduled runtime. Require an actual scheduled commit before declaring the recurring issue fixed.
