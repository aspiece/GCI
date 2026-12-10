#!/usr/bin/env node
'use strict';
// Staging-only publication planner. No network writes, no inferred availability.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
require('./validation.js');
const V = globalThis.CareerValidation;
const clone = x => JSON.parse(JSON.stringify(x));
const fingerprint = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function checked(board, now) {
  const r = V.validateBoard(board, now);
  if (r.fatal || r.errors.length || r.jobs.length !== board.jobs.length)
    throw Error(JSON.stringify({fatal:r.fatal,errors:r.errors}));
  return {stored:r.jobs.length,current:r.jobs.filter(j=>V.isCurrent(j,now)).length,
    hidden:r.jobs.filter(j=>!V.isCurrent(j,now)).map(j=>j.id)};
}
function prepare(board, proposal, now=new Date()) {
  checked(board,now);
  if (proposal.schemaVersion!==1 || proposal.expectedBoardFingerprint!==fingerprint(board) || !Array.isArray(proposal.changes))
    throw Error('Proposal does not match current board; rebase/review before publication');
  const out=clone(board), archive=[], touched=new Set(), fresh=new Set();
  for(const c of proposal.changes) {
    if(typeof c.id!=='string'||touched.has(c.id)) throw Error('Duplicate/missing change ID');
    touched.add(c.id);
    const i=out.jobs.findIndex(j=>j.id===c.id), old=out.jobs[i];
    if((old?fingerprint(old):null)!==c.expectedRecordFingerprint) throw Error('Record conflict: '+c.id);
    const e=c.evidence;
    if(!e||typeof e.note!=='string'||!e.note.trim()||!V.validDate(e.observedDate)||e.observedDate>V.localDate(now)||typeof e.url!=='string') throw Error('Missing dated evidence: '+c.id);
    if(c.kind==='pending') {
      if(!old||e.url!==old.url||e.observedDate<old.checked) throw Error('Invalid pending observation');
      out.jobs[i]={...old,verificationStatus:'recheck_pending',lastAttemptedDate:e.observedDate,verificationNote:[old.verificationNote,e.observedDate+': '+e.note].filter(Boolean).join('\n')};
    } else if(c.kind==='archive') {
      if(!old||e.url!==old.url||!['confirmed_closure','employer_expired'].includes(e.kind)) throw Error('Archive requires exact closure/expiry evidence');
      if(e.kind==='employer_expired'&&!(old.deadline&&old.deadline<V.localDate(now)||old.deadlineAt&&Date.parse(old.deadlineAt)<=now.getTime())) throw Error('Employer deadline not elapsed');
      archive.push({record:clone(old),evidence:clone(e)});out.jobs.splice(i,1);
    } else if(c.kind==='upsert') {
      const j=clone(c.record);
      if(!j||j.id!==c.id||j.url!==e.url||j.checked!==e.observedDate||j.applicationVerified!==e.observedDate||j.applicationEvidence!==e.kind||j.verificationStatus==='recheck_pending'||j.lastAttemptedDate<e.observedDate) throw Error('Evidence/record mismatch: '+c.id);
      if(!['manual_confirmed','official_apply_visible','official_instructions','platform_apply_visible','application_route_confirmed'].includes(e.kind)) throw Error('Unsupported evidence');
      if(e.kind==='manual_confirmed'&&(j.manualApplicationConfirmed!==e.observedDate||j.manualAvailabilityConfirmed!==e.observedDate)) throw Error('Missing dated manual confirmation');
      if(old&&(j.added!==old.added||j.checked<old.checked||j.applicationVerified<old.applicationVerified)) throw Error('Original dates must be preserved/monotonic');
      if(!old&&j.added!==V.localDate(now)) throw Error('New record added date must reflect publication day');
      if(!V.isCurrent(j,now)) throw Error('New/reverified vacancy not current');
      if(typeof j.verificationNote!=='string'||!j.verificationNote.includes(e.note)) throw Error('Evidence note must be preserved in record');
      // New hosts must be reviewed separately; never auto-approve them from candidate input.
      if(!V.safeUrl(j,out.approvedHosts)) throw Error('Unapproved application host/route');
      if(old)out.jobs[i]=j;else out.jobs.unshift(j);fresh.add(c.id);
    } else throw Error('Unknown change kind');
  }
  if(JSON.stringify(out.jobs)!==JSON.stringify(board.jobs)){out.updated=V.localDate(now);out.updatedAt=now.toISOString();}
  const summary=checked(out,now);
  for(const id of fresh)if(summary.hidden.includes(id))throw Error('Changed record hidden: '+id);
  return {board:out,archive,summary,changed:JSON.stringify(out)!==JSON.stringify(board)};
}
if(require.main===module){
  const args=process.argv.slice(2), board=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8'));
  if(args[0]==='audit')console.log(JSON.stringify({...checked(board,new Date()),boardFingerprint:fingerprint(board)},null,2));
  else if(args[0]==='prepare'&&args[1]&&args[2]){
    const result=prepare(board,JSON.parse(fs.readFileSync(args[1],'utf8')));
    // Output to a separate candidate file; never replace production jobs.json.
    if(path.resolve(args[2])===path.resolve(__dirname,'jobs.json'))throw Error('Refusing to overwrite production dataset');
    fs.writeFileSync(args[2],JSON.stringify(result,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify(result.summary));
  } else throw Error('Usage: publication-engine.cjs audit | prepare proposal.json candidate.json');
}
module.exports={prepare,checked,fingerprint};
