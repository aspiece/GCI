'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const fs=require('node:fs'),{plan}=require('./maintenance-planner.cjs'),{makeCheckpoint}=require('./shadow-evidence-checkpoint.cjs'),{prepareRecoveryHandoff:h}=require('./shadow-recovery-handoff.cjs');
const board=JSON.parse(fs.readFileSync(require.resolve('./jobs.json'),'utf8')),now=new Date('2026-12-11T23:50:00Z'),date='2026-12-11',token='simulation-writer',sha='a'.repeat(40);
const execution={date,status:'in_progress',lease:{owner:token,expiresAt:'2026-12-12T00:00:00Z'}};
const checkpoint={date,execution};
const all=plan(board,checkpoint,now).batches.flat(),ids=all.slice(0,2).map(x=>x.id);
const p={date,ids},run={id:7,head_sha:sha},index={status:'ready',producers:[run],consumers:[]};
const packet={runId:7,origin:{runId:7,headSha:sha},plan:p,checkpoint:makeCheckpoint(board,p,[{id:ids[0],url:all[0].url,observedAt:'2026-12-11T23:49:00Z',attempted:true,outcome:'requires_research',applicationVerified:false}],now)};
const exec=(override={})=>h({board,checkpoint,writerToken:token,index,packets:[packet],now,...override});
test('only the admitted writer gets a handoff; wrong, expired, or competing owners get none',()=>{
 a.equal(exec({writerToken:'wrong'}).reason,'no_admitted_writer');
 a.equal(exec({anotherRunActive:true}).reason,'another_run_active');
 a.equal(exec({checkpoint:{date,execution:{...execution,lease:{...execution.lease,expiresAt:now.toISOString()}}}}).reason,'no_admitted_writer');
});
test('handoff keeps the entire remaining queue and never promotes an attempted check to verified',()=>{
 const r=exec();a.equal(r.status,'evidence_handoff_ready');a.deepEqual(r.reusedAttemptIds,[ids[0]]);
 a.deepEqual(r.stillNeedsReviewIds,[ids[0]]);
 a.equal(r.pendingCollectionIds.length,all.length-1);
 a(r.pendingCollectionIds.includes(ids[1]));a.equal(r.fullyReverified,0);a.equal(r.publicationAuthorized,false);
 a.equal(Object.values(r).includes(token),false);
});
test('invalid or changed board cannot receive a recovery handoff',()=>{
 const changed={...board,jobs:board.jobs.map((j,i)=>i?j:{...j,title:j.title+' (synthetic)'})};
 a.equal(exec({board:changed}).reason,'no_eligible_checkpoint');
 a.equal(exec({board:null}).reason,'invalid_current_board_or_checkpoint');
});
