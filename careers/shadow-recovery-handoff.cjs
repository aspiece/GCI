'use strict';
// Read-only handoff preparation for the existing admitted maintenance writer.
// Never claims, renews, or releases a lease, verifies a vacancy, or writes data.
const guard=require('./maintenance-run-guard.cjs');
const {plan}=require('./maintenance-planner.cjs');
const {selectCheckpoint}=require('./shadow-checkpoint-selector.cjs');
const {resume}=require('./shadow-evidence-checkpoint.cjs');
function prepareRecoveryHandoff({board,checkpoint,writerToken,index,packets=[],receipts=[],anotherRunActive=false,now=new Date()}){
 const no=reason=>({status:'no_handoff',reason,reusedAttemptIds:[],qualificationReviewIds:[],stillNeedsReviewIds:[],pendingCollectionIds:[],fullyReverified:0,publicationAuthorized:false});
 if(anotherRunActive)return no('another_run_active');
 if(!guard.mayWrite(checkpoint?.execution,writerToken,now))return no('no_admitted_writer');
 let full;
 try{full=plan(board,checkpoint,now);}catch{return no('invalid_current_board_or_checkpoint');}
 const pending=new Map(full.batches.flat().map(x=>[x.id,x]));
 const result=selectCheckpoint({index,packets,receipts,board,now});
 if(result.status!=='ready_to_resume')return no(result.status);
 const item=packets.find(x=>x.runId===result.selected.runId);
 if(!item||item.plan.ids.some(id=>!pending.has(id)))return no('checkpoint_plan_not_subset_of_current_unresolved_queue');
 let recovered;
 try{recovered=resume(board,item.plan,item.checkpoint,now);}catch{return no('checkpoint_incompatible_with_current_board');}
 const saved=new Set(recovered.results.map(r=>r.id));
 return {status:'evidence_handoff_ready',checkpointRunId:item.runId,date:full.date,
  reusedAttemptIds:[...saved],
  qualificationReviewIds:recovered.results.filter(x=>x.outcome==='posting_and_apply_evidence_ready_for_review').map(x=>x.id),
  stillNeedsReviewIds:recovered.results.filter(x=>x.outcome!=='posting_and_apply_evidence_ready_for_review').map(x=>x.id),
  pendingCollectionIds:[...pending.keys()].filter(id=>!saved.has(id)),evidence:recovered.results,fullyReverified:0,publicationAuthorized:false};
}
module.exports={prepareRecoveryHandoff};