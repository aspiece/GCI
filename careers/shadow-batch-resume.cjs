'use strict';
const fs=require('node:fs');
const {makeCheckpoint,resume}=require('./shadow-evidence-checkpoint.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
function run(op, board, date, batch, paths, now=new Date()){
 const plan={date,ids:batch.map(x=>x.id)};
 if(op==='pack'){
  const rows=read(paths[0]).results;
  if(!Array.isArray(rows)||rows.length!==plan.ids.length)throw Error('Incomplete batch');
  return makeCheckpoint(board,plan,rows,now);
 }
 if(op==='restore'){
  const reused=new Map();
  for(const path of paths)try{
   for(const row of resume(board,plan,read(path),now).results)
    if(row.outcome==='posting_and_apply_evidence_ready_for_review'&&!reused.has(row.id))reused.set(row.id,row);
  }catch(e){console.error('Ignored incompatible prior batch: '+e.message);}
  return {results:[...reused.values()],pending:batch.filter(x=>!reused.has(x.id))};
 }
 if(op==='merge'){
  const rows=paths.flatMap(p=>read(p).results);
  if(rows.length!==plan.ids.length)throw Error('Missing batch results');
  const packet=makeCheckpoint(board,plan,rows,now);
  const byId=new Map(packet.results.map(r=>[r.id,r]));
  return {results:plan.ids.map(id=>byId.get(id))};
 }
 throw Error('Unknown batch command');
}
if(require.main===module){
 const [op,batchPath,...inputs]=process.argv.slice(2);
 const board=read('jobs.json'),{date}=read('out/vacancy-queue.json');
 const data=run(op,board,date,read(batchPath),inputs);
 console.log(JSON.stringify(data,null,2));
}
module.exports={run};
