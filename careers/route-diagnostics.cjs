#!/usr/bin/env node
'use strict';
// Read-only direct-route diagnostics. A response is a lead, never Apply verification.
const fs=require('node:fs'),path=require('node:path');
const {plan}=require('./maintenance-planner.cjs');
require('./validation.js');const V=globalThis.CareerValidation;
const platform=new Set(['Indeed','LinkedIn','ZipRecruiter','Michigan Talent Connect']);
async function probe(item,board,{fetcher=fetch,clock=()=>new Date()}={}){
  const record=board.jobs.find(j=>j.id===item.id);
  const base={id:item.id,url:item.url,observedAt:clock().toISOString(),applicationVerified:false};
  if(!record||record.url!==item.url||!V.safeUrl(record,board.approvedHosts))return {...base,attempted:false,outcome:'invalid_route'};
  if(platform.has(record.source))return {...base,attempted:false,outcome:'requires_approved_platform_research'};
  try{
    const r=await fetcher(item.url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'GeneseeLearningLab Careers public vacancy route check'}});
    const status=r.status;
    // No redirects, authentication, CAPTCHA bypass, or reading application forms.
    if(status>=300&&status<400){await r.body?.cancel();return {...base,attempted:true,status,outcome:'redirect_requires_review'};}
    if([401,403,429].includes(status)){await r.body?.cancel();return {...base,attempted:true,status,outcome:'access_limited'};}
    if(status===404||status===410){await r.body?.cancel();return {...base,attempted:true,status,outcome:'missing_route_requires_confirmation'};}
    if(!r.ok){await r.body?.cancel();return {...base,attempted:true,status,outcome:'http_failure'};}
    const type=r.headers.get('content-type')||'';
    if(!/text\/html|application\/json|text\/plain/i.test(type)){await r.body?.cancel();return {...base,attempted:true,status,outcome:'nontext_requires_review'};}
    const reader=r.body?.getReader();let body='',bytes=0;const decoder=new TextDecoder();
    if(reader)try{while(bytes<262144){const x=await reader.read();if(x.done)break;bytes+=x.value.length;body+=decoder.decode(x.value.subarray(0,Math.max(0,262144-(bytes-x.value.length))),{stream:true});}}finally{await reader.cancel();}
    const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const text=norm(body),title=norm(record.title);
    return {...base,attempted:true,status,outcome:'response_requires_evidence_review',signals:{titleTextPresent:!!title&&text.includes(title),applyTextPresent:/\bapply(?: now| for this| online)?\b/i.test(text),closureTextPresent:/\b(?:position is closed|job no longer posted|no longer accepting applications|job has expired)\b/i.test(text)},bodyBytesRead:Math.min(bytes,262144)};
  }catch(e){return {...base,attempted:true,outcome:'request_failure',error:String(e).slice(0,300)};}
}
async function run(board,checkpoint,{limit=15,fetcher=fetch,now=new Date()}={}){
  if(!Number.isInteger(limit)||limit<1||limit>20)throw Error('limit must be 1–20');
  const items=plan(board,checkpoint,now).batches.flat().filter(x=>!platform.has(x.source)).slice(0,limit),results=[];
  // Sequential to minimize load on local employer services. No automated retries.
  for(const item of items)results.push(await probe(item,board,{fetcher}));
  return {date:V.localDate(now),scope:'read-only route diagnostics; not completed verification',results,requests:results.filter(x=>x.attempted).length,successfulVerifications:0};
}
if(require.main===module){
 const b=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8')),c=JSON.parse(fs.readFileSync(path.join(__dirname,'maintenance-checkpoint.json'),'utf8'));
 run(b,c,{limit:Number(process.argv[2]||5)}).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={probe,run};
