#!/usr/bin/env node
'use strict';
// Promote a reviewed browser observation to a candidate, never directly to main.
// Reviewer must compare public qualification/deadline evidence to the stored record.
const fs=require('node:fs'),path=require('node:path');
const {fingerprint}=require('./publication-engine.cjs');
const {buildCandidate}=require('./research-handoff.cjs');
require('./validation.js');const V=globalThis.CareerValidation;
function fromBrowser(board,roster,pilot,reviews,now=new Date()){
 if(!Array.isArray(pilot?.results)||!Array.isArray(reviews))throw Error('Browser results and explicit reviews required');
 const changes=[],seen=new Set();
 for(const review of reviews){
  const j=board.jobs.find(x=>x.id===review.id),matches=pilot.results.filter(x=>x.id===review.id);
  if(!j||matches.length!==1||seen.has(review.id)||review.expectedRecordFingerprint!==fingerprint(j))throw Error('Missing or conflicting reviewed record: '+review.id);
  seen.add(review.id);
  const r=matches[0],date=V.localDate(new Date(r.observedAt));
  if(r.attempted!==true||r.status!==200||r.url!==j.url||r.outcome!=='posting_and_apply_evidence_ready_for_review'||!['routeMatch','titleMatch','locationMatch','employerMatch','requisitionMatch','visibleApply'].every(k=>r[k]===true)||r.closureSignal!==false||!Array.isArray(r.qualificationEvidence)||!r.qualificationEvidence.length)throw Error('Insufficient browser evidence: '+j.id);
  if(review.observedAt!==r.observedAt||review.qualificationsUnchanged!==true||review.deadlineUnchanged!==true||typeof review.note!=='string'||!review.note.trim())throw Error('Explicit matching qualification and deadline review required: '+j.id);
  if(!Number.isFinite(Date.parse(r.observedAt))||Date.parse(r.observedAt)>now.getTime()||date<j.checked||date<j.applicationVerified)throw Error('Invalid or older observation');
  const note=date+': Exact official vacancy and visible '+r.applyLabel+' reviewed in browser. '+review.note+' Application form not tested.';
  const record={...j,checked:date,applicationVerified:date,lastAttemptedDate:[j.lastAttemptedDate||date,date].sort().at(-1),verificationStatus:'verified',applicationEvidence:'official_apply_visible',verificationNote:[j.verificationNote,note].filter(Boolean).join('\n')};
  changes.push({id:j.id,kind:'upsert',expectedRecordFingerprint:fingerprint(j),record,evidence:{url:j.url,kind:'official_apply_visible',method:'official_public_page',observedAt:r.observedAt,observedDate:date,note,individualPostingConfirmed:true,applicationOptionConfirmed:true,qualificationsReviewed:true}});
 }
 return buildCandidate(board,roster,{schemaVersion:1,expectedBoardFingerprint:fingerprint(board),changes,sourceReviews:[]},now);
}
if(require.main===module){
 const [pilot,reviews,output]=process.argv.slice(2);
 if(!pilot||!reviews||!output||['jobs.json','source-review.json','maintenance-checkpoint.json'].includes(path.basename(output)))throw Error('Usage: browser-review-handoff.cjs evidence.json review.json candidate.json');
 const board=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8')),roster=JSON.parse(fs.readFileSync(path.join(__dirname,'source-review.json'),'utf8'));
 const result=fromBrowser(board,roster,JSON.parse(fs.readFileSync(pilot,'utf8')),JSON.parse(fs.readFileSync(reviews,'utf8')));
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary));
}
module.exports={fromBrowser};
