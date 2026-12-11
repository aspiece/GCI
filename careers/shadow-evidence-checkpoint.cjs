'use strict';
// Read-only collection checkpoint. This is not verified eligibility, fresh dates,
// publication authority, or a production checkpoint.
const crypto=require('node:crypto'),fs=require('node:fs');
require('./validation.js');
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const V=globalThis.CareerValidation;
const outcomes=new Set(['requires_research','posting_and_apply_evidence_ready_for_review','requires_current_inventory_and_notice_review']);
function context(board,plan){
 if(!V.validDate(plan?.date)||!Array.isArray(plan.ids)||!plan.ids.length||new Set(plan.ids).size!==plan.ids.length)throw Error('Invalid resume plan');
 const index=new Map(board.jobs.map(j=>[j.id,j]));
 if(index.size!==board.jobs.length||plan.ids.some(id=>!index.has(id)))throw Error('Resume plan contains unknown or duplicate listings');
 return {date:plan.date,boardDigest:digest(board),planDigest:digest(plan.ids.map(id=>[id,index.get(id).url])),index};
}
function checkedRows(rows,plan,x,now){
 if(!Array.isArray(rows)||rows.length>plan.ids.length||new Set(rows.map(r=>r?.id)).size!==rows.length)throw Error('Invalid checkpoint rows');
 const ids=new Set(plan.ids);
 for(const r of rows){
  const at=Date.parse(r?.observedAt);
  if(!ids.has(r?.id)||r.url!==x.index.get(r.id).url||typeof r.attempted!=='boolean'||r.applicationVerified!==false||!outcomes.has(r.outcome))throw Error('Invalid vacancy evidence');
  if(r.attempted&&(!Number.isFinite(at)||at>now.getTime()||V.localDate(new Date(at))!==x.date))throw Error('Attempt must have a current same-day timestamp');
 }
 return rows;
}
function makeCheckpoint(board,plan,rows,now=new Date()){
 const x=context(board,plan);
 if(x.date!==V.localDate(now))throw Error('Cannot checkpoint evidence across the Detroit day boundary');
 const valid=checkedRows(rows,plan,x,now);
 return {schemaVersion:1,date:x.date,boardDigest:x.boardDigest,planDigest:x.planDigest,results:valid};
}
function resume(board,plan,packet,now=new Date()){
 const x=context(board,plan);
 if(packet?.schemaVersion!==1||packet.date!==x.date||x.date!==V.localDate(now)||packet.boardDigest!==x.boardDigest||packet.planDigest!==x.planDigest)throw Error('Checkpoint belongs to a different day, board or plan');
 const rows=checkedRows(packet.results,plan,x,now);
 const collected=rows.filter(r=>r.attempted),seen=new Set(collected.map(r=>r.id));
 // A blocked request is an attempt in this pass, not a successful verification.
 // Unsupported/deferred rows remain pending. Any separately approved retry still
 // needs evidence; this step only avoids repeating collection for the same pass.
 return {collected:collected.length,fullyReverified:0,remaining:plan.ids.filter(id=>!seen.has(id)),results:collected};
}
if(require.main===module){
 const [op,boardPath,planPath,input]=process.argv.slice(2);
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const b=read(boardPath),p=read(planPath),data=read(input);
 if(!['pack','resume'].includes(op))throw Error('Expected pack or resume');
 console.log(JSON.stringify(op==='pack'?makeCheckpoint(b,p,data.results):resume(b,p,data),null,2));
}
module.exports={makeCheckpoint,resume};