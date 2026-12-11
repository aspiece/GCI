#!/usr/bin/env node
'use strict';
// Read-only maintenance planner: deterministic ordering, bounded work, honest outcomes.
// Does not scrape protected platforms or infer availability from HTTP success.
const fs=require('node:fs'),path=require('node:path');
require('./validation.js');
const V=globalThis.CareerValidation;
function queue(board,checkpoint={},now=new Date()){
  const today=V.localDate(now);
  const result=V.validateBoard(board,now);
  if(result.fatal||result.errors.length)throw Error('Invalid input board');
  const seen=checkpoint.date===today?checkpoint.maintenance?.outcomes||{}:{};
  const cutoff=j=>{
    const oldest=[j.checked,j.applicationVerified].sort()[0];
    const ageDay=new Date(Date.parse(oldest+'T00:00:00Z')+7*86400000).toISOString().slice(0,10);
    // deadlineOrder gives start of next Detroit day for date-only deadline.
    return Math.min(V.deadlineOrder({deadline:new Date(Date.parse(ageDay+'T00:00:00Z')-86400000).toISOString().slice(0,10)}),V.deadlineOrder(j));
  };
  return result.jobs.map(j=>({id:j.id,employer:j.employer,title:j.title,url:j.url,source:j.source,cutoff:new Date(cutoff(j)).toISOString(),current:V.isCurrent(j,now),priorOutcome:seen[j.id]?.outcome||null,route:['Indeed','LinkedIn','ZipRecruiter','Michigan Talent Connect'].includes(j.source)?'approved research route':'official employer research route'}))
    .sort((a,b)=>a.cutoff.localeCompare(b.cutoff)||a.id.localeCompare(b.id));
}
function plan(board,checkpoint,now=new Date(),batchSize=15){
  if(!Number.isInteger(batchSize)||batchSize<1||batchSize>20)throw Error('Batch size must be 1–20');
  const all=queue(board,checkpoint,now);
  // A journal entry is not automatically complete: only evidence with a same-day
  // observation, reconciled to the exact committed record, can skip a repeat.
  const items=all.map(x=>{const o=checkpoint.date===V.localDate(now)?checkpoint.maintenance?.outcomes?.[x.id]:null;const record=board.jobs.find(j=>j.id===x.id);const reconciled=o&&o.outcome==='reverified'&&o.observedAt&&Number.isFinite(Date.parse(o.observedAt))&&Date.parse(o.observedAt)<=now.getTime()&&V.localDate(new Date(o.observedAt))===V.localDate(now)&&o.url===record.url&&record.checked===V.localDate(now)&&record.applicationVerified===V.localDate(now);return {...x,disposition:reconciled?'reconciled_today':'needs_review'}});
  const pending=items.filter(x=>x.disposition==='needs_review');
  const batches=[];for(let i=0;i<pending.length;i+=batchSize)batches.push(pending.slice(i,i+batchSize));
  return {date:V.localDate(now),stored:items.length,reconciled:items.length-pending.length,needsReview:pending.length,attemptedByPlanner:0,batches};
}
if(require.main===module){
  const board=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8'));
  const checkpoint=JSON.parse(fs.readFileSync(path.join(__dirname,'maintenance-checkpoint.json'),'utf8'));
  console.log(JSON.stringify(plan(board,checkpoint),null,2));
}
module.exports={queue,plan};
