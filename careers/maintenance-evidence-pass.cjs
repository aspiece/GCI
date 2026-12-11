#!/usr/bin/env node
'use strict';
// Maintenance-only evidence pass over every stored vacancy. No discovery or writes.
const fs=require('node:fs'),path=require('node:path');
const {plan}=require('./maintenance-planner.cjs');
const {recipe,inspect}=require('./browser-evidence-adapters.cjs');
const {probe}=require('./route-diagnostics.cjs');
require('./validation.js');const V=globalThis.CareerValidation;
async function run(board,checkpoint,out){
 const p=plan(board,checkpoint,new Date()),records=new Map(board.jobs.map(j=>[j.id,j]));
 const {chromium}=require('playwright'),browser=await chromium.launch({headless:true});
 const all=[],write=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
 write('maintenance-plan.json',p);
 try{for(let n=0;n<p.batches.length;n++){
  const results=[];
  for(const item of p.batches[n]){
   const j=records.get(item.id);
   if(item.route==='approved research route'){results.push({id:item.id,url:item.url,source:j.source,attempted:false,outcome:'approved_platform_research_required'});continue}
   if(!V.safeUrl(j,board.approvedHosts)){results.push({id:item.id,url:item.url,attempted:false,outcome:'invalid_route'});continue}
   const r=recipe(j);
   if(r&&r.name!=='frontline_notice'){
    const ctx=await browser.newContext({acceptDownloads:false});
    try{results.push(await inspect(await ctx.newPage(),j,r))}catch(e){results.push({id:j.id,url:j.url,attempted:true,observedAt:new Date().toISOString(),outcome:'requires_research',error:String(e).slice(0,300)})}finally{await ctx.close()}
   }else{
    results.push(await probe(item,board));
   }
  }
  all.push(...results);
  // Each batch is flushed separately, not held until the entire run succeeds.
  write('batch-'+String(n+1).padStart(2,'0')+'.json',results);
  console.log(JSON.stringify({batch:n+1,planned:p.batches[n].length,attempted:results.filter(x=>x.attempted).length,ready:results.filter(x=>x.outcome==='posting_and_apply_evidence_ready_for_review').length,platformResearch:results.filter(x=>x.outcome==='approved_platform_research_required').length}));
 }}finally{await browser.close()}
 const ready=all.filter(x=>x.outcome==='posting_and_apply_evidence_ready_for_review');
 const report={date:p.date,scope:'maintenance evidence only; qualification review, publication and platform checks outstanding',stored:board.jobs.length,reconciled:p.reconciled,accountedFor:all.length,attempted:all.filter(x=>x.attempted).length,readyForReview:ready.length,approvedPlatformResearch:all.filter(x=>x.outcome==='approved_platform_research_required').length,otherUnattempted:all.filter(x=>!x.attempted&&x.outcome!=='approved_platform_research_required').length,verified:0,discoveryPerformed:false,productionChanged:false,applicationComplete:false,results:all};
 write('maintenance-evidence.json',report);
 console.log(JSON.stringify({...report,results:undefined},null,2));
 return report;
}
if(require.main===module){const out=process.argv[2];if(!out)throw Error('Output directory required');fs.mkdirSync(out,{recursive:true});const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'));run(read('jobs.json'),read('maintenance-checkpoint.json'),out).catch(e=>{console.error(e);process.exitCode=1});}
module.exports={run};
