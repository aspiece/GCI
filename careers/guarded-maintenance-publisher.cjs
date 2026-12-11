#!/usr/bin/env node
'use strict';
// Atomic existing-vacancy publisher. Explicit reviewed packet + preclaimed exclusive lease.
// No scheduling or lease acquisition; the calling owner must transfer authority first.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {localDate}=require('./maintenance-run-guard.cjs');
const {authorize}=require('./maintenance-publisher-handoff.cjs');
require('./validation.js');const V=globalThis.CareerValidation;
const hash=b=>crypto.createHash('sha256').update(JSON.stringify(b)).digest('hex');
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
function prepare(raw,checkpoint,source,packet,now=new Date()){
 const board=JSON.parse(raw),date=localDate(now);
 if(packet.schemaVersion!==1||packet.date!==date||checkpoint.date!==date)throw Error('Invalid publication packet date or schema');
 authorize(checkpoint.execution,packet,now);
 if(packet.expectedJobsBlob!==blob(raw)||!Array.isArray(packet.reviews)||!packet.reviews.length||packet.reviews.length>20)throw Error('Exact board snapshot and bounded review batch required');
 const out=structuredClone(board),cp=structuredClone(checkpoint),sr=structuredClone(source),seen=new Set(),audit=[];
 for(const r of packet.reviews){
  const j=out.jobs.find(x=>x.id===r.id),e=r.evidence;
  if(!j||seen.has(j.id)||hash(j)!==r.expectedRecordFingerprint||j.url!==e?.url||j.checked>=date||j.applicationVerified>=date)throw Error('Conflicting, duplicate or already renewed record '+r.id);
  if(!Number.isFinite(Date.parse(e.observedAt))||Date.parse(e.observedAt)>now.getTime()||localDate(new Date(e.observedAt))!==date||e.method!=='official_public_page'||e.kind!=='official_apply_visible'||e.individualPostingConfirmed!==true||e.applicationOptionConfirmed!==true||e.qualificationsReviewed!==true||e.deadlineReviewed!==true||typeof e.note!=='string'||!e.note.trim()||!e.runId||!V.safeUrl(j,out.approvedHosts)||j.deadline||j.deadlineAt)throw Error('Evidence gates not met '+r.id);
  seen.add(j.id);
  const prior={checked:j.checked,applicationVerified:j.applicationVerified};
  j.checked=date;j.applicationVerified=date;j.lastAttemptedDate=date;j.verificationStatus='verified';j.applicationEvidence='official_apply_visible';
  j.verificationNote=[j.verificationNote,date+': '+e.note].filter(Boolean).join('\n');
  j.qualifications={...j.qualifications,reviewBasis:date+': Exact official posting qualifications and application control reviewed.'};
  if(!V.isCurrent(j,now))throw Error('Renewed record not current '+r.id);
  audit.push({id:j.id,url:j.url,outcome:'reverified',observedAt:e.observedAt,note:e.note,runId:e.runId,previousChecked:prior.checked,previousApplicationVerified:prior.applicationVerified});
 }
 out.updated=date;out.updatedAt=now.toISOString();
 const v=V.validateBoard(out,now);if(v.fatal||v.errors.length||v.jobs.length!==board.jobs.length)throw Error('Board invalid: '+JSON.stringify(v.errors));
 if(!cp.maintenance||!cp.maintenance.outcomes||!Array.isArray(cp.maintenance.attemptedIds))throw Error('Maintenance journal missing');
 for(const a of audit)cp.maintenance.outcomes[a.id]={...a,priorObservation:cp.maintenance.outcomes[a.id]||null};
 cp.maintenance.attemptedIds=[...new Set([...cp.maintenance.attemptedIds,...audit.map(a=>a.id)])];
 cp.maintenance.unattemptedIds=out.jobs.map(j=>j.id).filter(id=>!cp.maintenance.attemptedIds.includes(id));
 // Release in the same atomic commit, preserving the standing scheduler state.
 cp.execution={...cp.execution,status:'incomplete',lease:null,lastProgressAt:now.toISOString(),publicationVerified:false,publisherHandoff:null,publisherMode:null,publisherTransfer:null,deterministicPublication:{id:packet.id,date,finishedAt:now.toISOString(),ids:[...seen],publicReadback:'pending'}};
 sr.maintenanceMigrationBatches=[...(sr.maintenanceMigrationBatches||[]),{date,handoffId:packet.id,scope:'deterministic existing-vacancy renewal only',outcomes:audit}];
 return {board:out,checkpoint:cp,source:sr,summary:{stored:out.jobs.length,current:v.jobs.filter(j=>V.isCurrent(j,now)).length,changed:[...seen],dailyMaintenanceComplete:false}};
}
if(require.main===module){
 const dir=process.argv[2],packetPath=process.argv[3];if(!dir||!packetPath)throw Error('Usage: guarded-maintenance-publisher.cjs careers packet.json');
 const read=n=>fs.readFileSync(path.join(dir,n));const packet=JSON.parse(fs.readFileSync(packetPath));
 const result=prepare(read('jobs.json'),JSON.parse(read('maintenance-checkpoint.json')),JSON.parse(read('source-review.json')),packet);
 for(const [file,value] of [['jobs.json',result.board],['maintenance-checkpoint.json',result.checkpoint],['source-review.json',result.source]])fs.writeFileSync(path.join(dir,file),JSON.stringify(value,null,2)+'\n');
 console.log(JSON.stringify(result.summary));
}
module.exports={prepare,hash,blob};
