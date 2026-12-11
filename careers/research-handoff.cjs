#!/usr/bin/env node
'use strict';
// Convert a dated, explicit research handoff into a validated candidate.
// Never changes production or treats a network diagnostic as eligibility.
const fs=require('node:fs'),path=require('node:path');
const {prepare,fingerprint}=require('./publication-engine.cjs');
require('./validation.js');const V=globalThis.CareerValidation;
const allowedMethods=new Set(['official_public_page','approved_platform_page','owner_confirmation','official_notice']);
const allowedOutcomes=new Set(['partial','blocked','complete']);
const exactDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&V.validDate(s.slice(0,10))&&Number.isFinite(Date.parse(s));
function buildCandidate(board,roster,packet,now=new Date()){
 if(!packet||packet.schemaVersion!==1||packet.expectedBoardFingerprint!==fingerprint(board)||!Array.isArray(packet.changes)||!Array.isArray(packet.sourceReviews))throw Error('Research packet must match exact board snapshot');
 const known=new Set(roster.sources.map(x=>x.name)),reviewed=new Set();
 for(const s of packet.sourceReviews){
  if(!known.has(s.name)||reviewed.has(s.name)||!allowedOutcomes.has(s.scope)||!Array.isArray(s.observedUrls)||!Array.isArray(s.filters)||typeof s.note!=='string'||!s.note.trim())throw Error('Invalid source review');
  reviewed.add(s.name);
  if(!s.observedUrls.length||s.observedUrls.some(u=>typeof u!=='string'||!u.startsWith('https://')))throw Error('Source review needs observed public URLs');
  if(s.scope==='complete'&&(!s.filters.length||s.allRelevantPagesReviewed!==true||s.individualVacancyOnly===true))throw Error('Complete inventory requires documented full scope');
 }
 const ids=new Set();
 for(const c of packet.changes){
  const e=c.evidence;
  if(!e||!allowedMethods.has(e.method)||!exactDate(e.observedAt)||Date.parse(e.observedAt)>now.getTime()||V.localDate(new Date(e.observedAt))!==e.observedDate)throw Error('Explicit dated observation required: '+c.id);
  if(ids.has(c.id))throw Error('Duplicate change');ids.add(c.id);
  if(c.kind==='upsert'){
   if(e.individualPostingConfirmed!==true||e.applicationOptionConfirmed!==true||e.qualificationsReviewed!==true)throw Error('Missing vacancy-specific evidence: '+c.id);
   if(e.kind==='manual_confirmed'&&e.method!=='owner_confirmation')throw Error('Manual evidence requires owner confirmation');
   if(e.method==='owner_confirmation'&&e.kind!=='manual_confirmed')throw Error('Do not disguise owner observation as automated verification');
   if(e.kind==='platform_apply_visible'&&e.method!=='approved_platform_page')throw Error('Platform evidence requires approved platform review');
   if(e.kind==='official_instructions'&&!['official_notice','official_public_page'].includes(e.method))throw Error('Official instructions require official evidence');
   if(e.kind==='official_apply_visible'&&e.method!=='official_public_page')throw Error('Official Apply evidence requires official page');
  }
  if(c.kind==='archive'&&(!['official_public_page','official_notice','approved_platform_page','owner_confirmation'].includes(e.method)||e.closureOrDeadlineConfirmed!==true))throw Error('Archive needs explicit closure or deadline confirmation');
 }
 // Explicit requisition identifiers, when known, must be unique within employer.
 // Also rely on shared validator for URL and employer/title/location duplicates.
 const result=prepare(board,{schemaVersion:1,expectedBoardFingerprint:packet.expectedBoardFingerprint,changes:packet.changes},now);
 const reqs=new Set();
 for(const j of result.board.jobs){
  if(typeof j.requisition!=='string'||!j.requisition.trim())continue;
  const k=j.employer.trim().toLowerCase()+'|'+j.requisition.trim().toLowerCase();
  if(reqs.has(k))throw Error('Duplicate employer requisition: '+j.requisition);reqs.add(k);
 }
 return {...result,sourceReviews:packet.sourceReviews,scope:'validated candidate only; not committed or deployed'};
}
if(require.main===module){
 const [input,output]=process.argv.slice(2);
 if(!input||!output||['jobs.json','source-review.json','maintenance-checkpoint.json'].includes(path.basename(output)))throw Error('Usage: research-handoff.cjs packet.json separate-candidate.json');
 const board=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8')),roster=JSON.parse(fs.readFileSync(path.join(__dirname,'source-review.json'),'utf8'));
 const result=buildCandidate(board,roster,JSON.parse(fs.readFileSync(input,'utf8')));
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(result.summary));
}
module.exports={buildCandidate};
