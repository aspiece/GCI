'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {makeCheckpoint,resume}=require('./shadow-evidence-checkpoint.cjs');
const now=new Date('2026-12-11T18:05:00Z'),plan={date:'2026-12-11',ids:['one','two','three']};
const board={jobs:plan.ids.map(id=>({id,url:'https://example.org/'+id}))};
const row=(id,extra={})=>({id,url:'https://example.org/'+id,observedAt:'2026-12-11T18:00:00Z',attempted:true,outcome:'requires_research',applicationVerified:false,...extra});
test('resume keeps actual blocked attempts but requeues unsupported rows; neither is a reverification',()=>{
 const p=makeCheckpoint(board,plan,[row('one',{status:429}),row('two',{attempted:false})],now);
 const r=resume(board,plan,JSON.parse(JSON.stringify(p)),now);
 assert.deepEqual(r.remaining,['two','three']);
 assert.equal(r.collected,1);assert.equal(r.fullyReverified,0);assert.equal(r.results[0].status,429);
});
test('changed board, order, job URL, Detroit date, or duplicate IDs cannot reuse a checkpoint',()=>{
 const p=makeCheckpoint(board,plan,[row('one')],now);
 const later=new Date('2026-12-12T05:00:00Z');
 assert.throws(()=>resume(board,plan,p,later));
 assert.throws(()=>resume(board,{...plan,ids:['two','one','three']},p,now));
 assert.throws(()=>resume({...board,updated:'today'},plan,p,now));
 assert.throws(()=>resume(board,plan,{...p,results:[row('one',{url:'https://example.org/other'})]},now));
 assert.throws(()=>makeCheckpoint(board,plan,[row('one'),row('one')],now));
});
test('reject future attempts, earlier dates and any attempt to present collection as verified',()=>{
 for(const r of [row('one',{observedAt:'2026-12-11T18:06:00Z'}),row('one',{observedAt:'2026-12-10T18:00:00Z'}),row('one',{applicationVerified:true}),row('unknown')])assert.throws(()=>makeCheckpoint(board,plan,[r],now));
});