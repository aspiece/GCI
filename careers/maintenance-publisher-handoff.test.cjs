'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {admit,mayWrite}=require('./maintenance-run-guard.cjs');
const {transfer,authorize}=require('./maintenance-publisher-handoff.cjs');
const now=new Date('2026-12-11T15:00:00Z'),date='2026-12-11';
const owner='primary-owner',newOwner='publisher-owner',handoffId='test-handoff',packet={id:handoffId,date,leaseOwner:newOwner};
const admitted=()=>admit({slot:'primary',token:owner,now}).execution;
const opts={fromOwner:owner,toOwner:newOwner,handoffId,slot:'primary'};
test('primary transfers single exclusive lease and cannot write again',()=>{
 const e=transfer(admitted(),opts,now);
 assert.equal(mayWrite(e,owner,now),false);
 assert.equal(mayWrite(e,newOwner,now),true);
 assert.equal(authorize(e,packet,now),true);
 assert.equal(e.primaryStarted,true);assert.equal(e.retryUsed,false);
 assert.equal(admit({execution:e,slot:'retry',token:'other',now}).action,'skip_running');
});
test('retry transfer retains consumed retry slot',()=>{
 const e=admit({slot:'retry',token:owner,now}).execution;
 const p=transfer(e,{...opts,slot:'retry'},now);
 assert.equal(p.retryUsed,true);assert.equal(authorize(p,packet,now),true);
});
test('reject wrong owner, unadmitted slot, reuse, forged handoff and expired lease',()=>{
 const e=admitted();
 assert.throws(()=>transfer(e,{...opts,fromOwner:'wrong'},now));
 assert.throws(()=>transfer(e,{...opts,slot:'retry'},now));
 assert.throws(()=>transfer(e,{...opts,toOwner:owner},now));
 const t=transfer(e,opts,now);
 assert.throws(()=>transfer(t,{...opts,fromOwner:newOwner,toOwner:'second'},now));
 assert.throws(()=>authorize(t,{...packet,id:'wrong'},now));
 assert.throws(()=>authorize({...t,publisherTransfer:null},packet,now));
 assert.throws(()=>authorize(t,packet,new Date(now.getTime()+720001)));
});
test('explicit owner migration remains supported',()=>{
 const e={...admitted(),publisherMode:'owner_authorized_migration',publisherHandoff:handoffId,lease:{owner:newOwner,expiresAt:new Date(now.getTime()+720000).toISOString()}};
 assert.equal(authorize(e,packet,now),true);
 assert.throws(()=>authorize({...e,publisherMode:'unknown'},packet,now));
});
