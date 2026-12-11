'use strict';
const t=require('node:test'),a=require('node:assert/strict');
const s=require('./shadow-checkpoint-selector.cjs'),{makeCheckpoint}=require('./shadow-evidence-checkpoint.cjs');
const repo='aspiece/GCI',now=new Date('2026-12-11T23:50:00Z'),sha='a'.repeat(40);
const run=(id,more={})=>({id,repository:{full_name:repo},head_repository:{full_name:repo},head_branch:'careers-publication-rebuild',path:s.WORKFLOW,event:'push',status:'completed',conclusion:'success',head_sha:sha,created_at:'2026-12-11T23:45:00Z',...more});
const art=(r,name,more={})=>({name,expired:false,expires_at:'2026-12-12T23:45:00Z',workflow_run:{id:r.id,head_sha:r.head_sha},...more});
const p=run(1),q=run(2),b={jobs:[{id:'one',url:'https://example.org/one'},{id:'two',url:'https://example.org/two'}]},plan={date:'2026-12-11',ids:['one','two']};
const attempt={id:'one',url:b.jobs[0].url,observedAt:'2026-12-11T23:46:00Z',attempted:true,outcome:'requires_research',applicationVerified:false};
const packet={runId:p.id,origin:{runId:p.id,headSha:p.head_sha},plan,checkpoint:makeCheckpoint(b,plan,[attempt],now)};
const select=(x={})=>s.selectCheckpoint({index:s.findCheckpoints([p,q],{1:[art(p,s.PARTIAL)],2:[art(q,s.PROOF)]},repo,now),packets:[packet],receipts:[],board:b,now,...x});
t('automatically selects an unconsumed compatible checkpoint and returns only pending IDs',()=>{
 a.deepEqual(select().selected,{runId:1,reusedAttempts:1,remaining:['two']});
});
t('consumed and changed-board checkpoints cannot be selected',()=>{
 const proof={producerRunId:1,consumerRunId:2,reusedAttemptIds:['one'],newAttemptIds:['two'],repeatedRequests:0,productionWrites:0};
 a.equal(select({receipts:[{runId:2,proof}]}).rejections[0].reason,'already_consumed');
 a.equal(select({receipts:[{runId:99,proof}]}).status,'ready_to_resume');
 a.equal(select({board:{...b,jobs:[...b.jobs,{id:'three',url:'https://example.org/three'}]}}).rejections[0].reason,'checkpoint_incompatible_with_live_board_or_plan');
});
t('fails closed when a matching workflow is active, and ignores wrong origin, date, or ambiguous artifact',()=>{
 a.equal(s.findCheckpoints([p,run(2,{status:'in_progress'})],{},repo,now).status,'busy');
 for(const bad of [run(2,{head_branch:'main'}),run(2,{created_at:'2026-12-10T23:45:00Z'}),run(2,{head_repository:{full_name:'third-party/fork'}})])
  a.equal(s.findCheckpoints([bad],{2:[art(bad,s.PARTIAL)]},repo,now).producers.length,0);
 a.equal(s.findCheckpoints([p],{1:[art(p,s.PARTIAL),art(p,s.PARTIAL)]},repo,now).producers.length,0);
 a.equal(s.findCheckpoints([p],{1:[art(p,s.PARTIAL,{expired:true})]},repo,now).producers.length,0);
});
t('refuses a checkpoint downloaded with a mismatched origin',()=>{
 a.equal(select({packets:[{...packet,origin:{runId:99,headSha:sha}}]}).rejections[0].reason,'incorrect_artifact_origin');
});
t('a newer failed run may have consumed evidence; no automatic replay',()=>{
 const later=run(3,{created_at:'2026-12-11T23:49:00Z',conclusion:'failure'});
 a.equal(s.findCheckpoints([p,later],{1:[art(p,s.PARTIAL)]},repo,now).status,'later_run_failed_needs_review');
});
