#!/usr/bin/env node
'use strict';
// Read-only daily orchestration report; unresolved work stays explicit.
const fs=require('node:fs'),path=require('node:path');
const {fingerprint}=require('./publication-engine.cjs');
function summarize(board,roster,vacancyPlan,sourcePlan,browser,discovery){
 const jobs=new Set(board.jobs.map(j=>j.id)),sources=new Set(roster.sources.map(s=>s.name));
 const browserRows=browser.results||[],sourceRows=discovery.results||[];
 const pending=new Set((vacancyPlan.batches||[]).flat().map(x=>x.id));
 const reconciled=board.jobs.filter(x=>!pending.has(x.id)).map(x=>x.id);
 const attempted=new Set(browserRows.filter(x=>x.attempted===true&&jobs.has(x.id)).map(x=>x.id));
 const ready=browserRows.filter(x=>attempted.has(x.id)&&x.outcome==='posting_and_apply_evidence_ready_for_review');
 const sourceAttempts=new Set(sourceRows.filter(x=>x.attempted===true&&sources.has(x.name)).map(x=>x.name));
 const core=sourcePlan.core||[],rotation=sourcePlan.rotation||[],coreNames=new Set(core.map(x=>x.name));
 const coreResults=sourceRows.filter(x=>coreNames.has(x.name));
 const leads=sourceRows.flatMap(x=>x.leads||[]).filter(x=>!x.existingUrlMatch&&x.geographySignal!=='outside Michigan');
 return {date:vacancyPlan.date,boardFingerprint:fingerprint(board),mode:'shadow_only',applicationComplete:false,published:0,stored:board.jobs.length,
 maintenance:{reconciledToday:reconciled.length,planned:pending.size,unsupportedOrDeferred:browserRows.filter(x=>x.attempted!==true).map(x=>x.id),browserAttempted:attempted.size,readyForQualificationReview:ready.length,fullyReverified:0,unattempted:board.jobs.filter(x=>pending.has(x.id)&&!attempted.has(x.id)).map(x=>x.id),requiresResearch:browserRows.filter(x=>x.outcome!=='posting_and_apply_evidence_ready_for_review').map(x=>({id:x.id,url:x.url,outcome:x.outcome})),reviewReady:ready.map(x=>({id:x.id,url:x.url,observedAt:x.observedAt,qualificationEvidence:x.qualificationEvidence,deadlineEvidence:x.deadlineEvidence}))},
 discovery:{sourceAttempts:sourceAttempts.size,networkAttempts:discovery.networkAttempts??null,completeInventories:sourceRows.filter(x=>x.completeInventory===true&&!x.sharedRouteOf&&sourceAttempts.has(x.name)).length,corePublicRouteAttempts:coreResults.filter(x=>x.attempted&&!x.sharedRouteOf).length,corePlatformOutstanding:coreResults.filter(x=>x.outcome==='requires_platform_search').map(x=>x.name),coreRouteOutcomes:coreResults.map(x=>({name:x.name,attempted:x.attempted,outcome:x.outcome,status:x.status,sharedRouteOf:x.sharedRouteOf,advertisedOpenings:x.advertisedOpenings,visibleJobCards:x.visibleJobCards})),coreNotAttempted:core.filter(x=>!sourceAttempts.has(x.name)).map(x=>x.name),rotationNotAttempted:rotation.filter(x=>!sourceAttempts.has(x.name)).map(x=>x.name),rotationTarget:sourcePlan.rotationTarget,unmatchedLeadCount:discovery.unmatchedLeads,qualificationQueue:leads.sort((a,b)=>Number(b.geographySignal==='Genesee County')-Number(a.geographySignal==='Genesee County')||Number(b.geographySignal==='Nearby')-Number(a.geographySignal==='Nearby')||Number(b.possibleGraduatePath)-Number(a.possibleGraduatePath)),qualifyingNewVacancies:0},
 blockers:['Shadow workflow has no production write permission.','Browser observations require qualification/deadline review before candidate promotion.','Core platform research and unattempted employer routes remain outstanding.']};
}
if(require.main===module){const dir=process.argv[2];if(!dir)throw Error('Report directory required');const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));const r=summarize(read(path.join(__dirname,'jobs.json')),read(path.join(__dirname,'source-review.json')),read(path.join(dir,'vacancy-queue.json')),read(path.join(dir,'source-queue.json')),read(path.join(dir,'browser-evidence.json')),read(path.join(dir,'discovery.json')));fs.writeFileSync(path.join(dir,'daily-shadow-summary.json'),JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({date:r.date,stored:r.stored,maintenance:{reconciledToday:r.maintenance.reconciledToday,planned:r.maintenance.planned,attempted:r.maintenance.browserAttempted,ready:r.maintenance.readyForQualificationReview,unattempted:r.maintenance.unattempted.length},discovery:{sources:r.discovery.sourceAttempts,coreRemaining:r.discovery.coreNotAttempted.length,corePublicRouteAttempts:r.discovery.corePublicRouteAttempts,coreRouteOutcomes:r.discovery.coreRouteOutcomes,completeInventories:r.discovery.completeInventories,leads:r.discovery.qualificationQueue.length},published:r.published,applicationComplete:r.applicationComplete},null,2));}
module.exports={summarize};
