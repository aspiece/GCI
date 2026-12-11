'use strict';
// Read-only selection of staging recovery artifacts. No action or writer authority.
const {resume}=require('./shadow-evidence-checkpoint.cjs');
require('./validation.js');
const V=globalThis.CareerValidation;
const WORKFLOW='.github/workflows/careers-cross-run-recovery.yml';
const BRANCH='careers-publication-rebuild';
const PARTIAL='careers-cross-run-partial';
const PROOF='careers-cross-run-proof';
function trusted(run,repository){
 return Number.isSafeInteger(run?.id)&&run.id>0&&run.repository?.full_name===repository&&run.head_repository?.full_name===repository&&run.head_branch===BRANCH&&run.path===WORKFLOW&&run.event==='push'&&/^[a-f0-9]{40}$/.test(run.head_sha||'');
}
function todayRun(run,now){
 const ts=Date.parse(run.created_at);
 return Number.isFinite(ts)&&ts<=now.getTime()&&V.localDate(new Date(ts))===V.localDate(now);
}
function validArtifact(run,artifacts,name,now){
 const matches=(artifacts||[]).filter(a=>a.name===name);
 if(matches.length!==1)return false;
 const a=matches[0],until=Date.parse(a.expires_at);
 return !a.expired&&Number.isFinite(until)&&until>now.getTime()&&a.workflow_run?.id===run.id&&a.workflow_run?.head_sha===run.head_sha;
}
function findCheckpoints(runs,artifacts,repository,now=new Date()){
 const sameDay=runs.filter(r=>trusted(r,repository)&&todayRun(r,now));
 if(sameDay.some(r=>r.status!=='completed'))return {status:'busy',producers:[],consumers:[]};
 const good=sameDay.filter(r=>r.conclusion==='success');
 const anyProducer=good.filter(r=>validArtifact(r,artifacts[r.id],PARTIAL,now));
 if(sameDay.some(r=>r.conclusion==='failure'&&anyProducer.some(p=>Date.parse(r.created_at)>=Date.parse(p.created_at))))return {status:'later_run_failed_needs_review',producers:[],consumers:[]};
 const sort=(a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id-a.id;
 return {status:'ready',
  producers:good.filter(r=>validArtifact(r,artifacts[r.id],PARTIAL,now)).sort(sort),
  consumers:good.filter(r=>validArtifact(r,artifacts[r.id],PROOF,now)).sort(sort)};
}
function selectCheckpoint({index,packets,receipts,board,now=new Date()}){
 if(index.status!=='ready')return {status:index.status,rejections:[],selected:null};
 const candidates=new Map(index.producers.map(r=>[r.id,r]));
 const finished=new Map(index.consumers.map(r=>[r.id,r]));
 const consumed=new Set();
 for(const {runId,proof} of receipts){
  const run=finished.get(runId),source=candidates.get(proof?.producerRunId);
  if(!run||!source||run.id===source.id||Date.parse(run.created_at)<Date.parse(source.created_at))continue;
  if(proof.consumerRunId===run.id&&proof.productionWrites===0&&proof.repeatedRequests===0
    &&Array.isArray(proof.reusedAttemptIds)&&proof.reusedAttemptIds.length>0&&Array.isArray(proof.newAttemptIds)
    &&new Set([...proof.reusedAttemptIds,...proof.newAttemptIds]).size===proof.reusedAttemptIds.length+proof.newAttemptIds.length)consumed.add(source.id);
 }
 const rejections=[];
 for(const run of index.producers){
  if(consumed.has(run.id)){rejections.push({runId:run.id,reason:'already_consumed'});continue}
  const item=packets.find(x=>x.runId===run.id);
  if(!item||item.origin?.runId!==run.id||item.origin?.headSha!==run.head_sha){rejections.push({runId:run.id,reason:'incorrect_artifact_origin'});continue}
  try{
   const r=resume(board,item.plan,item.checkpoint,now);
   if(!r.collected||!r.remaining.length){rejections.push({runId:run.id,reason:'no_remaining_checkpoint_work'});continue}
   return {status:'ready_to_resume',rejections,selected:{runId:run.id,remaining:r.remaining,reusedAttempts:r.collected}};
  }catch{rejections.push({runId:run.id,reason:'checkpoint_incompatible_with_live_board_or_plan'});}
 }
 return {status:'no_eligible_checkpoint',rejections,selected:null};
}
module.exports={trusted,findCheckpoints,selectCheckpoint,WORKFLOW,PARTIAL,PROOF};