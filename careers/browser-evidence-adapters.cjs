#!/usr/bin/env node
'use strict';
// Browser-assisted evidence extraction. Staging only; no applications, no writes.
const fs=require('node:fs'),path=require('node:path');
require('./validation.js');const V=globalThis.CareerValidation;
const norm=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
const has=(hay,needle)=>!!norm(needle)&&(' '+norm(hay)+' ').includes(' '+norm(needle)+' ');
const APPLY=/^(apply|apply now|apply for (this|the) (position|job)|apply online|apply for this job)$/i;
function recipe(j){
 const u=new URL(j.url);
 if(u.hostname==='recruitingbypaycor.com'&&u.pathname==='/career/JobIntroduction.action'&&u.searchParams.get('clientId')&&u.searchParams.get('id'))return {name:'paycor',req:u.searchParams.get('id'),host:u.hostname,path:u.pathname,client:u.searchParams.get('clientId')};
 if(u.hostname==='www.borgwarner.com'&&u.pathname==='/careers/job-search'&&/^R\d{4}-\d+$/.test(u.searchParams.get('id')||''))return {name:'borgwarner',req:u.searchParams.get('id'),host:u.hostname,path:u.pathname};
 if(u.hostname==='jobs.redroverk12.com'&&/^\/org\/[^/]+\/opening\/\d+\/?$/.test(u.pathname))return {name:'redrover',req:u.pathname.split('/').filter(Boolean).at(-1),host:u.hostname,path:u.pathname.replace(/\/$/,'')};
 if(u.hostname==='unitedsmarttech-1.betterteam.com'&&/^\/[a-z0-9-]+\/?$/.test(u.pathname))return {name:'betterteam',host:u.hostname,path:u.pathname};
 if(u.hostname==='gabletek.applytojob.com'&&/^\/apply\/[A-Za-z0-9]+\/[^/]+\/?$/.test(u.pathname))return {name:'jazzhr',host:u.hostname,path:u.pathname};
 if(u.hostname==='search-careers.gm.com'&&/^\/en\/jobs\/jr-\d+\/[^/]+\/?$/i.test(u.pathname))return {name:'gm',req:u.pathname.split('/')[3].toUpperCase(),host:u.hostname,path:u.pathname};
 if(u.hostname==='careers.hitachi.com'&&/\/job\/R\d+\/?$/.test(u.pathname))return {name:'hitachi',host:u.hostname,path:u.pathname};
 if(u.hostname==='jobs.lear.com'&&/^\/job\/.+\/\d+\/$/.test(u.pathname))return {name:'lear',host:u.hostname,path:u.pathname};
 if(/(?:^|\.)applitrack\.com$/.test(u.hostname))return {name:'frontline_notice',host:u.hostname,path:u.pathname};
 if(/\.myworkdayjobs\.com$/.test(u.hostname))return {name:'workday',host:u.hostname,path:u.pathname};
 return null;
}
function sameRoute(r,finalUrl){
 try{const u=new URL(finalUrl);if(u.protocol!=='https:'||u.hostname!==r.host)return false;
 if(r.name==='paycor')return u.pathname===r.path&&u.searchParams.get('id')===r.req&&u.searchParams.get('clientId')===r.client;
 if(r.name==='borgwarner')return u.pathname===r.path&&u.searchParams.get('id')===r.req;
 if(r.name==='redrover')return u.pathname.replace(/\/$/,'')===r.path;
 return u.pathname===r.path;
 }catch{return false}
}
function evaluate(j,r,snapshot){
 const body=snapshot.body||'',headings=snapshot.headings||[],titleMatch=headings.some(x=>norm(x)===norm(j.title))||body.split('\n').some(x=>norm(x)===norm(j.title));
 const city=j.location.split(',')[0].replace(/\s*\(.*$/,'').trim();
 const locationMatch=has(body,city);
 // Partner listings may separate the hiring company's name and its brand.
 const employerMatch=has(body,j.employer)
   ||(r.name==='betterteam'&&norm(j.employer)==='united smart tech ubreakifix by asurion'
       &&has(body,'United Smart Tech')&&has(body,'uBreakiFix by Asurion'))
   ||(r.name==='lear'&&norm(j.employer)==='lear corporation'
       &&norm(snapshot.pageTitle).endsWith(' job details lear corporation'));
 const closedSignal=/\b(?:position (?:is|has been) closed|job (?:is )?no longer posted|no longer accepting applications|job has expired|posting (?:is|has been) closed)\b/i.test(body);
 const routeMatch=sameRoute(r,snapshot.finalUrl);
 const controls=(snapshot.controls||[]).filter(x=>{
  const label=String(x.label||'').trim();
  return x.visible===true&&x.enabled===true&&APPLY.test(r.name==='lear'?label.replace(/\s*»$/,'').trim():label);
 });
 let apply=controls[0]||null;
 if(r.name==='jazzhr'){
  apply=(snapshot.controls||[]).find(x=>x.visible===true&&x.enabled===true
   &&/^submit application$/i.test(String(x.label||'').trim())
   &&x.embeddedApplicationForm===true&&sameRoute(r,x.formTarget))||null;
 }
 if(r.name==='gm')apply=controls.find(x=>{
  try{
   const u=new URL(x.href,snapshot.finalUrl);
   return u.protocol==='https:'&&u.hostname==='generalmotors.wd5.myworkdayjobs.com'
    &&u.pathname.split('/').filter(Boolean).some(part=>part.toUpperCase().endsWith('_'+r.req));
  }catch{return false}
 })||null;
 if(r.name==='borgwarner')apply=controls.find(x=>{try{const u=new URL(x.href,snapshot.finalUrl);return u.protocol==='https:'&&u.hostname==='borgwarner.wd5.myworkdayjobs.com'&&u.pathname.includes(r.req);}catch{return false}})||null;
 // Shared confirmation: exact title line and locality, employer identity, exact
 // requisition route, enabled visible job-specific Apply control, no closure signal.
 // For BorgWarner the requisition must also occur in visible detail text.
 const requisitionMatch=['borgwarner','gm'].includes(r.name)?has(body,r.req):routeMatch;
 const identity=routeMatch&&titleMatch&&locationMatch&&employerMatch&&requisitionMatch;
 const supported=['paycor','borgwarner','redrover','betterteam','jazzhr','gm','hitachi','lear'].includes(r.name);
 const positive=snapshot.status===200&&supported&&identity&&!!apply&&!closedSignal;
 const qualificationLines=body.split('\n').map(x=>x.trim()).filter(x=>x&&/qualification|requirements|years of|years'|degree|certification|high school|experience|enroll|deadline|closing date|student|school|GPA|scripting|circuit|network/i.test(x)).filter(x=>!/@|https?:|(?:\b\d{3}[-. ]\d{3}[-. ]\d{4}\b)/i.test(x));
 const deadlineLines=body.split('\n').map(x=>x.trim()).filter(x=>/closing date|application deadline|apply by|posting (?:end|close)|until filled/i.test(x)).filter(x=>!/@|https?:/i.test(x));
 return {adapter:r.name,routeMatch,titleMatch,locationMatch,employerMatch,requisitionMatch,visibleApply:!!apply,applyLabel:apply?.label||null,applyHref:apply?.href||null,closureSignal:closedSignal,qualificationCueCount:qualificationLines.length,qualificationEvidence:positive?qualificationLines.slice(0,24).map(x=>x.slice(0,400)):[],deadlineEvidence:positive?deadlineLines.slice(0,8).map(x=>x.slice(0,300)):[],qualificationReviewRequired:true,outcome:positive?'posting_and_apply_evidence_ready_for_review':'requires_research',applicationVerified:false};
}
async function inspect(page,j,r){
 let observedAt=new Date().toISOString();
 try{
  if(r.name==='frontline_notice')return {id:j.id,url:j.url,adapter:r.name,observedAt,attempted:false,outcome:'requires_current_inventory_and_notice_review',applicationVerified:false};
  const response=await page.goto(j.url,{waitUntil:'domcontentloaded',timeout:18000});
  const status=response?.status()??null;
  // Wait briefly for ordinary rendering, not for challenges or hidden endpoints.
  if(status===200)await page.waitForTimeout(1200);
  const finalUrl=page.url();
  if(status!==200||!sameRoute(r,finalUrl))return {id:j.id,url:j.url,adapter:r.name,observedAt,attempted:true,status,finalUrl:finalUrl.split(/[?#]/,1)[0],outcome:'requires_research',applicationVerified:false};
  const snapshot=await page.evaluate(()=>{
   const visible=e=>!!(e.getClientRects().length)&&getComputedStyle(e).visibility==='visible'&&getComputedStyle(e).display!=='none';
   return {pageTitle:document.title,body:(document.body?.innerText||'').slice(0,100000),headings:[...document.querySelectorAll('h1,h2,h3,[role=heading]')].filter(visible).map(e=>e.innerText.trim()),controls:[...document.querySelectorAll('a[href],button,input[type=submit],input[type=button],[role=button]')].filter(visible).map(e=>{
    const jazzSubmitLink=e.tagName==='A'&&e.id==='resumator-submit-resume'&&e.getAttribute('href')==='#';
    const form=e.form||(jazzSubmitLink?e.closest('form'):null);
    const isSubmit=jazzSubmitLink||((e.tagName==='BUTTON'||e.tagName==='INPUT')&&e.type==='submit');
    const fields=['resumator-firstname-value','resumator-lastname-value','resumator-email-value'];
    const embeddedApplicationForm=!!(isSubmit&&form?.id==='form_submit_new_resume'
      &&form.method.toLowerCase()==='post'
      &&fields.every(id=>{const input=form.querySelector('#'+id);return input&&!input.disabled&&visible(input);})
      &&form.querySelector('input[type=file][name=resumator-resume-value]'));
    return {label:(e.innerText||e.value||e.getAttribute('aria-label')||'').trim(),href:e.getAttribute('href'),visible:true,enabled:!e.disabled&&e.getAttribute('aria-disabled')!=='true',embeddedApplicationForm,formTarget:embeddedApplicationForm?(e.hasAttribute('formaction')?e.formAction:form.action):null};
   }).filter(x=>/^(?:apply\b|submit application$)/i.test(x.label))};
  });
  observedAt=new Date().toISOString();
  const evidence=evaluate(j,r,{...snapshot,status,finalUrl});
  return {id:j.id,url:j.url,observedAt,attempted:true,status,finalUrl,...evidence};
 }catch(e){return {id:j.id,url:j.url,adapter:r.name,observedAt,attempted:true,outcome:'requires_research',applicationVerified:false,error:String(e).slice(0,300)}}
}
async function run(board,{limit=8,ids=null}={}){
 if(!Number.isInteger(limit)||limit<1||limit>15)throw Error('limit must be 1–15');
 const val=V.validateBoard(board,new Date());if(val.fatal||val.errors.length)throw Error('Invalid board');
 const records=val.jobs.filter(j=>V.safeUrl(j,board.approvedHosts)&&recipe(j));
 if(ids!==null&&(!Array.isArray(ids)||ids.length>20||new Set(ids).size!==ids.length||ids.some(id=>!val.jobs.some(j=>j.id===id))))throw Error('Invalid batch IDs');
 const prioritized=[];for(const type of ['redrover','borgwarner','paycor','frontline_notice','workday']){const j=records.find(x=>recipe(x).name===type);if(j)prioritized.push(j);}
 for(const j of records.filter(x=>recipe(x).name==='borgwarner'))if(!prioritized.includes(j))prioritized.push(j);
 for(const j of records)if(!prioritized.includes(j))prioritized.push(j);
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true});
 const results=[];
 const selected=ids===null?prioritized.slice(0,limit):ids.map(id=>val.jobs.find(j=>j.id===id));
 try{for(const j of selected){
  if(!V.safeUrl(j,board.approvedHosts)||!recipe(j)){results.push({id:j.id,url:j.url,attempted:false,outcome:'requires_research',applicationVerified:false});continue;}
  const context=await browser.newContext({acceptDownloads:false});
  try{const page=await context.newPage();results.push(await inspect(page,j,recipe(j)));}finally{await context.close()}
 }}finally{await browser.close()}
 return {date:V.localDate(),scope:'staged browser evidence; no publication or confirmed qualification review',attempted:results.filter(x=>x.attempted).length,readyForReview:results.filter(x=>x.outcome==='posting_and_apply_evidence_ready_for_review').length,successfulVerifications:0,results};
}
if(require.main===module){const b=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8'));run(b,process.argv[2]==='--batch'?{ids:JSON.parse(fs.readFileSync(process.argv[3],'utf8')).map(x=>typeof x==='string'?x:x.id)}:{limit:Number(process.argv[2]||8)}).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});}
module.exports={recipe,sameRoute,evaluate,inspect,run};
