#!/usr/bin/env node
'use strict';
// Read-only deployment and freshness monitor. Never mutates jobs or evidence.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
require('./validation.js');const V=globalThis.CareerValidation;
const {isComplete}=require('./maintenance-run-guard.cjs');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const board=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8'));
const checkpoint=JSON.parse(fs.readFileSync(path.join(__dirname,'maintenance-checkpoint.json'),'utf8'));
const now=new Date();
const result=V.validateBoard(board,now);
if(result.fatal||result.errors.length||result.jobs.length!==board.jobs.length)throw Error('Stored board invalid: '+JSON.stringify(result.errors));
const visible=result.jobs.filter(j=>V.isVisible(j,now));
const hidden=result.jobs.filter(j=>!V.isVisible(j,now));
const report={checkedAt:now.toISOString(),date:V.localDate(now),stored:board.jobs.length,visible:visible.length,current:visible.filter(j=>V.isCurrent(j,now)).length,recheckNeeded:visible.filter(j=>V.needsAvailabilityCheck(j,now)).length,hidden:hidden.length,hiddenIds:hidden.map(j=>j.id),checkpointDate:checkpoint.date,maintenanceStatus:checkpoint.execution?.status??'unknown',committedDigest:digest(JSON.stringify(board)),deployment:'unverified'};
async function main(){
  let lastError;
  for(let i=0;i<3;i++){
    try{
      const r=await fetch('https://geneseelearninglab.com/careers/jobs.json?health='+Date.now(),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
      if(!r.ok)throw Error('HTTP '+r.status);
      const publicBoard=await r.json();
      const validated=V.validateBoard(publicBoard,new Date());
      if(validated.fatal||validated.errors.length||validated.jobs.length!==publicBoard.jobs.length)throw Error('Public board failed validation');
      report.publicDigest=digest(JSON.stringify(publicBoard));
      if(report.publicDigest!==report.committedDigest)throw Error('Public payload does not match checked-out board');
      report.deployment='matches_checked_out_board';
      report.publicVisibleIds=validated.jobs.filter(j=>V.isVisible(j)).map(j=>j.id);
      console.log(JSON.stringify(report,null,2));
      if(process.argv.includes('--require-maintenance-complete')&&(checkpoint.date!==V.localDate(now)||!isComplete(checkpoint.execution))){
        console.error('Daily vacancy/core-source maintenance is not verified complete; deployment matches but maintenance needs attention.');
        process.exitCode=2;
      }
      return;
    }catch(e){lastError=String(e);if(i<2)await new Promise(r=>setTimeout(r,10000));}
  }
  report.error=lastError;console.log(JSON.stringify(report,null,2));process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
