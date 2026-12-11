#!/usr/bin/env node
'use strict';
// Read-only discovery: public employer inventory pages, explicit links only.
// A discovered link is not a verified opening, a complete inventory, or an eligible job.
const fs=require('node:fs'),path=require('node:path');
require('./validation.js');const V=globalThis.CareerValidation;
const TECH=/\b(?:it|information technology|computer|network|networking|cybersecurity|security analyst|software|programmer|programming|developer|data analyst|data science|business intelligence|ai|automation|robotics?|plc|controls?|electronic[s]?|electrical|engineering technician|field service|cad|bim|drafter|device repair|technical support|technology|technician|apprentice|trainee|intern|co.op)\b/i;
const FIRST=/\b(?:apprentice|trainee|entry.level|junior|technician|technical support|help desk|device repair|paid training)\b/i;
const LOCAL=/\b(?:flint|fenton|burton|grand blanc|davison|swartz creek|flushing|clio|mount morris|montrose|linden|goodrich|genesee|beecher|kearsley|atherton|bentley)\b/i;
const NEARBY=/\b(?:lapeer|imlay city|almont|north branch|owosso|corunna|durand|byron|holly|ortonville|brandon|davisburg|springfield|clarkston|oxford|lake orion|auburn hills|hartland|howell|brighton|fowlerville|bridgeport|caro|vassar|frankenmuth|milford)\b/i;
const NONTECH=/\b(?:instructor|teacher|para.educator|paraprofessional|custodian|bus driver|food service)\b/i;
function geography(s){
 const matches=[];
 const pattern=/\b([A-Za-z][A-Za-z .'-]{0,48}),\s*(MI|Michigan|[A-Z]{2})\b/g;
 for(const m of String(s||'').matchAll(pattern)){
  const city=m[1].trim(),state=m[2];
  if(state==='MI'||state==='Michigan'){
   const local=city.match(LOCAL),nearby=city.match(NEARBY);
   if(local)matches.push({area:'Genesee County',location:local[0]+', MI'});
   else if(nearby)matches.push({area:'Nearby',location:nearby[0]+', MI'});
   else matches.push({area:'Michigan location requires review',location:null});
  }else if(/^(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)$/.test(state))matches.push({area:'outside Michigan',location:null});
 }
 const areas=[...new Set(matches.map(x=>x.area))];
 if(areas.length===1)return matches[0];
 return {area:'unknown',location:null};
}
const CONFIG=[
 {name:'GISD Red Rover',employer:'Genesee Intermediate School District',host:'jobs.redroverk12.com',inventory:'/org/GISD',kind:'redrover',local:true},
 {name:'GECS Red Rover',employer:'Genesee Education Consultant Services (GECS)',host:'jobs.redroverk12.com',inventory:'/org/GECS',kind:'redrover',local:true},
 {name:'United Smart Tech (uBreakiFix by Asurion)',employer:'United Smart Tech (uBreakiFix by Asurion)',host:'unitedsmarttech-1.betterteam.com',inventory:'/',kind:'betterteam',local:false},
 {name:'Miller Industries',employer:'Miller Industries',host:'www.millc.com',inventory:'/careers/',kind:'paycor',local:false},
 {name:'GableTek',employer:'GableTek',host:'gabletek.com',inventory:'/services/careers.html',kind:'jazzhr',local:false}
];

const PLATFORM_NAMES=new Set(['Indeed','LinkedIn']);
// Exact public school routes from the approved source roster; a changed URL is
// reported for review rather than fetched automatically.
const SCHOOL_ROUTES=new Map([
 ['GISD/GECS','https://www.geneseeisd.org/inside-gisd/gisd-jobs'],
 ['GISD official hiring hub','https://www.geneseeisd.org/inside-gisd/gisd-jobs'],
 ['Mid-Michigan Area Public Schools Consortium','https://www.applitrack.com/gcaps/onlineapp/default.aspx'],
 ['Shiawassee RESD','https://www.sresd.org/about-us/departments/business-office/job-opportunities/'],
 ['Shiawassee County Employment Consortium','https://jobs.redroverk12.com/org/1374'],
 ['Lapeer County ISD','https://www.lapeerisd.org/page/employment-opportunities/'],
 ['Oakland Human Resources Consortium','https://www.oakland.k12.mi.us/careers/ohrc'],
 ['Livingston ESA','https://www.livingstonesa.org/o/lesa/page/join-our-team'],
 ['Livingston ESA Application Consortium','https://www.applitrack.com/lesa/onlineapp/default.aspx'],
 ['Oakland Schools ISD','https://www.applitrack.com/oaklandschools/onlineapp/default.aspx?Category=Technology']
]);
const FRONTLINE=new Map([
 ['Mid-Michigan Area Public Schools Consortium',{tenant:'gcaps',category:'Technology'}],
 ['Oakland Schools ISD',{tenant:'oaklandschools',category:'Technology'}],
 ['Livingston ESA Application Consortium',{tenant:'lesa',category:null}]
]);
function routeKey(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 u.hash='';u.searchParams.sort();u.pathname=u.pathname.replace(/\/$/,'')||'/';return u.href;
 }catch{return null}
}
function sourceTasks(sourcePlan){
 const core=Array.isArray(sourcePlan?.core)?sourcePlan.core:[];
 const rotation=Array.isArray(sourcePlan?.rotation)?sourcePlan.rotation:[];
 const known=new Map(CONFIG.map(x=>[x.name,x]));
 const toTask=(x,scope)=>{
  const planned=routeKey(x.url), c=known.get(x.name);
  if(PLATFORM_NAMES.has(x.name))return {name:x.name,scope,skip:'requires_platform_search'};
  const expected=c?routeKey('https://'+c.host+c.inventory):routeKey(SCHOOL_ROUTES.get(x.name));
  if(!expected||!planned||expected!==planned)return {name:x.name,scope,skip:!planned?'missing_roster_route':'route_not_supported'};
  const u=new URL(planned);
  const front=FRONTLINE.get(x.name);
  if(front){
   if(front.category){
    // This is Frontline's ordinary public job-postings embed, not the landing page shell.
    u.pathname='/'+front.tenant+'/onlineapp/jobpostings/view.asp';
    u.search='';
    u.searchParams.set('category',front.category);
    u.searchParams.set('embed','1');
   }
   return {name:x.name,scope,url:routeKey(u.href),config:{name:x.name,employer:x.name,host:u.hostname,inventory:u.pathname,kind:'frontline',tenant:front.tenant,category:front.category,local:front.tenant==='gcaps'}};
  }
  const config=c||(x.name==='Shiawassee County Employment Consortium'
    ?{name:x.name,employer:x.name,host:u.hostname,inventory:u.pathname,kind:'redrover',local:false}
    :{name:x.name,employer:x.name,host:u.hostname,inventory:u.pathname,kind:'school_route_audit',local:false});
  return {name:x.name,scope,url:planned,config};
 };
 const mandatory=core.map(x=>toTask(x,'core'));
 const included=new Set(mandatory.map(x=>x.name));
 let rotationProbes=0;
 const eligible=rotation.filter(x=>!included.has(x.name)).map(x=>toTask(x,'rotation'));
 // Keep this first rollout bounded. Unsupported rotation routes remain outstanding.
 const rotating=eligible.map(t=>t.skip?t:(rotationProbes++<3?t:{name:t.name,scope:'rotation',skip:'rotation_probe_budget'}));
 return [...mandatory,...rotating];
}

function canonical(href,base,config){
 try{const u=new URL(href,base);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;u.hash='';
 if(config.kind==='redrover'){if(u.hostname!==config.host||!new RegExp('^'+config.inventory+'/opening/\\d+/?$','i').test(u.pathname))return null;u.search='';u.pathname=u.pathname.replace(/\/$/,'');}
 else if(config.kind==='betterteam'){if(u.hostname!==config.host||!/^\/[a-z0-9][a-z0-9-]+\/?$/i.test(u.pathname)||/^\/(?:careers|jobs|apply|contact|about|privacy|terms)\/?$/i.test(u.pathname))return null;u.search='';u.pathname=u.pathname.replace(/\/$/,'');}
 else if(config.kind==='paycor'){if(u.hostname!=='recruitingbypaycor.com'||u.pathname!=='/career/JobIntroduction.action'||!u.searchParams.get('id')||!u.searchParams.get('clientId'))return null;for(const k of [...u.searchParams.keys()])if(!['id','clientId','lang','source'].includes(k))u.searchParams.delete(k);}
 else if(config.kind==='jazzhr'){if(u.hostname!=='gabletek.applytojob.com'||!/^\/apply\/[A-Za-z0-9]+\/[^/]+\/?$/.test(u.pathname))return null;u.search='';}
 else if(config.kind==='frontline'){
  if(u.hostname!=='www.applitrack.com'||u.pathname.toLowerCase().split('/')[1]!==config.tenant||!/^\/[^/]+\/onlineapp\/(?:jobpostings\/view\.asp|default\.aspx)$/i.test(u.pathname))return null;
  const ids=[...u.searchParams].filter(([k])=>k.toLowerCase()==='applitrackjobid');
  if(ids.length!==1||!/^\d+(?:_\d+)?$/.test(ids[0][1]))return null;
  for(const k of [...u.searchParams.keys()])if(!['applitrackjobid','applitracklayoutmode','applitrackviewposting','embed','category','district'].includes(k.toLowerCase()))u.searchParams.delete(k);
 }
 else return null;
 return u.href;
 }catch{return null}
}
function frontlineAttachmentKey(value,tenant){
 try{const u=new URL(value);
 if(u.protocol!=='https:'||u.hostname!=='www.applitrack.com'||u.username||u.password||u.port)return null;
 const path=u.pathname.toLowerCase().match(/^\/([a-z0-9-]+)\/onlineapp\/1browsefile\.aspx$/);
 const ids=[...u.searchParams].filter(([k])=>k.toLowerCase()==='id');
 if(!path||(tenant&&path[1]!==tenant)||ids.length!==1||!/^\d+$/.test(ids[0][1]))return null;
 return u.hostname+'|'+path[1]+'|attachment|'+ids[0][1];
 }catch{return null}
}
function identity(url){
 try{
 const u=new URL(url);
 if(u.hostname==='jobs.redroverk12.com')return u.hostname+u.pathname.replace(/\/$/,'').toLowerCase();
 if(u.hostname==='recruitingbypaycor.com')return u.hostname+'|'+u.searchParams.get('clientId')+'|'+u.searchParams.get('id');
 if(u.hostname==='gabletek.applytojob.com')return u.hostname+'|'+u.pathname.split('/')[2];
 if(['www.indeed.com','indeed.com'].includes(u.hostname)&&u.pathname==='/viewjob'){
  const id=u.searchParams.getAll('jk');
  return id.length===1&&/^[a-f0-9]{16}$/i.test(id[0])?'indeed.com|'+id[0].toLowerCase():u.href;
 }
 if(['www.linkedin.com','linkedin.com'].includes(u.hostname)&&u.pathname.startsWith('/jobs/view/')){
  const id=u.pathname.match(/^\/jobs\/view\/(?:[^/]*-)?(\d+)\/?$/);
  return id?'linkedin.com|'+id[1]:u.href;
 }
 if(u.hostname==='www.applitrack.com'){
  const key=frontlineAttachmentKey(url);if(key)return key;
  const pair=[...u.searchParams].filter(([k])=>k.toLowerCase()==='applitrackjobid');
  if(pair.length===1&&/^\d+(?:_\d+)?$/.test(pair[0][1]))return u.hostname+'|'+u.pathname.split('/')[1].toLowerCase()+'|'+pair[0][1].split('_')[0];
  return u.href;
 }
 return u.hostname+u.pathname.replace(/\/$/,'').toLowerCase();
 }catch{return url}
}
const matchText=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function classifyLinks(links,config,board,base){
 const known=new Map(board.jobs.map(j=>[identity(j.url),j])),seen=new Set(),leads=[],attachmentUse=new Map();
 // A general job description can be shared by several requisitions. Count actual
 // cards before using attachment matches; ambiguous matches never suppress a lead.
 for(const a of links)for(const k of new Set(a.attachmentKeys||[]))attachmentUse.set(k,(attachmentUse.get(k)||0)+1);
 for(const a of links){
  const url=canonical(a.href,base,config);if(!url)continue;
  const key=identity(url);if(seen.has(key))continue;seen.add(key);
  const title=String(a.label||'').trim().replace(/\s+/g,' ').slice(0,180);
  const context=String(a.context||'').trim().replace(/\s+/g,' ').slice(0,350);
  if(!title||NONTECH.test(title)||/\b(?:test only|do not apply)\b/i.test(title)||!TECH.test(title+' '+context))continue;
  const geo=geography(context), employer=a.district||config.employer;
  const possibleGraduatePath=FIRST.test(title)&&!NONTECH.test(title),localSignal=geo.area==='Genesee County'||(config.local&&geo.area==='unknown');
  const sameEmployerTitle=j=>matchText(j.title)===matchText(title)&&!!matchText(employer)&&matchText(j.employer)===matchText(employer);
  const attachmentMatches=board.jobs.filter(j=>(a.attachmentKeys||[]).includes(frontlineAttachmentKey(j.url,config.tenant)));
  const exactAttachment=attachmentMatches.length===1&&sameEmployerTitle(attachmentMatches[0])&&attachmentUse.get(frontlineAttachmentKey(attachmentMatches[0].url,config.tenant))===1?attachmentMatches[0]:null;
  const exact=known.get(key)||exactAttachment;
  const possible=exact?[]:board.jobs.filter(j=>attachmentMatches.includes(j)||sameEmployerTitle(j)).map(j=>j.id).filter(Boolean);
  const duplicateBasis=known.has(key)?'same_posting_identity':exactAttachment?'same_official_attachment_and_district_title':possible.length?'possible_same_vacancy':'none';
  leads.push({source:config.name,employer,url,titleSignal:title,localSignal,locationSignal:geo.location,geographySignal:geo.area,possibleGraduatePath,existingUrlMatch:!!exact,duplicateBasis,existingJobId:exact?.id??null,possibleDuplicateJobIds:possible,qualificationStatus:'not reviewed',applicationStatus:'not reviewed',status:'lead_only'});
 }
 return leads.sort((a,b)=>Number(b.localSignal)-Number(a.localSignal)||Number(b.geographySignal==='Nearby')-Number(a.geographySignal==='Nearby')||Number(a.geographySignal==='outside Michigan')-Number(b.geographySignal==='outside Michigan')||Number(b.possibleGraduatePath)-Number(a.possibleGraduatePath)||a.titleSignal.localeCompare(b.titleSignal));
}
function inspectRedRoverInventory(snapshot,c,base){
 const ids=new Set(),links=[];
 const advertised=snapshot.advertised;
 for(const card of snapshot.cards||[]){
  // Some public cards omit the printed RR number. Their unique same-tenant
  // details link still identifies the vacancy. Never override a conflicting number.
  const candidates=new Map();
  for(const link of card.candidates||[card]){
   const url=canonical(link.href,base,c),label=String(link.label||'').trim();
   if(url&&label&&!/^apply(?: now)?$/i.test(label))candidates.set(url,label);
  }
  if(candidates.size!==1)continue;
  const [[url,label]]=candidates,id=url.split('/').at(-1),printed=String(card.postingId||'');
  if((printed&&printed!==id)||ids.has(id))continue;
  ids.add(id);links.push({href:url,label,context:card.context,postingId:id,identitySource:printed?'visible_number_and_link':'unique_same_tenant_link'});
 }
 return {links,advertised:advertised??null,completeInventory:Number.isSafeInteger(advertised)&&advertised>0&&!snapshot.loading&&!snapshot.hasMore&&(snapshot.cards||[]).length===advertised&&ids.size===advertised};
}
async function readRedRoverInventory(page){
 // Wait for the public vacancy cards, not an HTTP 200 or a fixed sleep.
 await page.waitForFunction(()=>{
  const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
  const match=(document.body?.innerText||'').match(/Found\s+([\d,]+)\s+job openings?\b/i);
  const loading=[...document.querySelectorAll('[role=progressbar]')].some(visible);
  return !!match&&Number(match[1].replaceAll(',',''))>0&&!loading&&[...document.querySelectorAll('[aria-label="job opening"]')].filter(visible).length===Number(match[1].replaceAll(',',''));
 },{},{timeout:12000}).catch(()=>{});
 return page.evaluate(()=>{
  const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
  const match=(document.body?.innerText||'').match(/Found\s+([\d,]+)\s+job openings?\b/i);
  const loading=[...document.querySelectorAll('[role=progressbar]')].some(visible);
  const hasMore=[...document.querySelectorAll('a,button,[role=button]')].filter(visible).some(e=>!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&/^(?:next(?: page)?|go to next page|load more(?: jobs)?|show more jobs)$/i.test((e.getAttribute('aria-label')||e.innerText||'').trim()));
  const cards=[...document.querySelectorAll('[aria-label="job opening"]')].filter(visible).slice(0,700).map(card=>{
   const context=card.innerText||'', postingId=context.match(/Job ID:\s*RR-(\d+)\b/i)?.[1];
   const candidates=[...card.querySelectorAll('a[href]')].filter(visible).map(a=>({href:a.href,label:a.innerText.trim()}));
   return {candidates,context,postingId};
  });
  return {advertised:match?Number(match[1].replaceAll(',','')):null,loading,hasMore,cards};
 });
}
function inspectFrontlineInventory(snapshot,c,base){
 const links=[],seen=new Set();
 for(const row of snapshot.cards||[]){
  const id=String(row.id||'');
  if(!/^\d+$/.test(id)||!row.title||seen.has(id))continue;
  const matches=new Set((row.links||[]).map(href=>canonical(href,base,c)).filter(url=>{
   if(!url)return false;
   const pair=[...new URL(url).searchParams].find(([k])=>k.toLowerCase()==='applitrackjobid');
   return pair?.[1].split('_')[0]===id;
  }));
  if(matches.size!==1)continue;
  const attachmentKeys=[...new Set((row.links||[]).map(href=>frontlineAttachmentKey(href,c.tenant)).filter(Boolean))];
  seen.add(id);links.push({href:[...matches][0],label:row.title,context:row.context,district:row.district,attachmentKeys});
 }
 const categoryComplete=!!c.category&&snapshot.technologyHeader===true&&Number.isSafeInteger(snapshot.advertised)&&snapshot.advertised>0&&!snapshot.hasMore&&(snapshot.cards||[]).length===snapshot.advertised&&seen.size===snapshot.advertised;
 return {links,categoryComplete,advertised:snapshot.advertised??null};
}
async function readFrontlineInventory(page){
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.postingsList')).some(e=>e.getClientRects().length&&/JobID:\s*\d+/i.test(e.innerText||'')),{},{timeout:8500}).catch(()=>{});
 return page.evaluate(()=>{
  const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
  const text=document.body?.innerText||'';
  const match=text.match(/All Types\s*(?:»|›|>)\s*Technology\s*\(([\d,]+)\s+openings?\)/i);
  const cards=[...document.querySelectorAll('.postingsList')].filter(visible).slice(0,700).map(e=>{
   const context=e.innerText||'',title=(e.querySelector('table.title td#wrapword, table.title td')?.innerText||'').trim();
   const district=context.match(/(?:^|\n)\s*District:\s*([^\n]+)/i)?.[1]?.trim()||null;
   return {title,district,id:context.match(/JobID:\s*(\d+)\b/i)?.[1]??e.id.match(/^p(\d+)(?:_\d+)?$/i)?.[1],context,links:[...e.querySelectorAll('a[href]')].map(a=>a.href)};
  });
  const hasMore=[...document.querySelectorAll('a,button,input[type=button]')].filter(visible).some(e=>!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&/^(?:next(?: page)?|go to next page|load more(?: jobs)?|show more jobs)$/i.test((e.getAttribute('aria-label')||e.innerText||e.value||'').trim()));
  return {cards,hasMore,technologyHeader:!!match,advertised:match?Number(match[1].replaceAll(',','')):null};
 });
}
async function run(board,sourcePlan){
 const {chromium}=require('playwright'),browser=await chromium.launch({headless:true});
 const results=[],observed=new Map();
 try{for(const task of sourceTasks(sourcePlan)){
  const {config:c,name,scope,url}=task;
  if(task.skip){results.push({name,scope,attempted:false,outcome:task.skip,leads:[]});continue}
  const prior=observed.get(url);
  if(prior){results.push({...prior,name,scope,sharedRouteOf:prior.name,leads:[]});continue}
  const save=(row)=>{const v={name,scope,route:url,attempted:true,observedAt:new Date().toISOString(),...row};observed.set(url,v);results.push(v)};
  const context=await browser.newContext({acceptDownloads:false});
  try{
   const page=await context.newPage(),response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:15000});
   const status=response?.status()??null;
   if(status===200&&!['redrover','frontline'].includes(c.kind))await page.waitForTimeout(1000);
   const finalUrl=page.url();
   if(status!==200||routeKey(finalUrl)!==url){
    save({status,outcome:status===403||status===429?'blocked_or_rate_limited':status===200?'unexpected_redirect':'requires_research',leads:[]});
    continue;
   }
   if(c.kind==='frontline'){
    const inv=inspectFrontlineInventory(await readFrontlineInventory(page),c,finalUrl);
    const leads=classifyLinks(inv.links,c,board,finalUrl);
    save({status,outcome:inv.categoryComplete?'complete_category_inventory':inv.links.length?'partial_inventory':'inventory_not_observed',completeInventory:false,categoryComplete:inv.categoryComplete,category:c.category,advertisedOpenings:inv.advertised,visibleJobCards:inv.links.length,leads});
    continue;
   }
   if(c.kind==='redrover'){
    const inv=inspectRedRoverInventory(await readRedRoverInventory(page),c,finalUrl);
    const leads=classifyLinks(inv.links,c,board,finalUrl);
    save({status,outcome:inv.completeInventory?'complete_inventory':inv.links.length?'partial_inventory':inv.advertised===0?'unconfirmed_empty_inventory':'inventory_not_observed',completeInventory:inv.completeInventory,advertisedOpenings:inv.advertised,visibleJobCards:inv.links.length,leads});
    continue;
   }
   const links=await page.evaluate(()=>[...document.querySelectorAll('a[href]')].filter(a=>a.getClientRects().length&&getComputedStyle(a).visibility==='visible').slice(0,700).map(a=>({href:a.href,label:(a.innerText||a.getAttribute('aria-label')||'').trim(),context:(()=>{let best=a.innerText||'';for(let el=a.parentElement,depth=0;el&&depth<5;el=el.parentElement,depth++){const t=(el.innerText||'').trim();if(t.length>500)break;const destinations=new Set([...el.querySelectorAll('a[href]')].map(x=>x.href));if(destinations.size>1)break;if(t.length>best.length)best=t;}return best.slice(0,350)})()})));
   const leads=classifyLinks(links,c,board,finalUrl);
   const relevantLinks=c.kind==='school_route_audit'?links.filter(a=>/employment|vacanc|current openings|job (?:opportunities|postings|openings)|apply|position/i.test(a.label)).length:links.filter(a=>canonical(a.href,finalUrl,c)).length;
   save({status,outcome:relevantLinks?(c.kind==='school_route_audit'?'official_route_reviewed_inventory_pending':'partial_inventory'):'inventory_not_observed',visibleLinksInspected:links.length,relevantLinks,completeInventory:false,leads});
  }catch(e){save({outcome:'blocked_or_failed',errorType:e.name,leads:[]});}finally{await context.close()}
 }}finally{await browser.close()}
 const all=results.flatMap(x=>x.leads),unique=[...new Map(all.map(x=>[identity(x.url),x])).values()];
 return {date:sourcePlan.date,scope:'read-only planned public source checks; a complete inventory means all advertised public cards were observed, not verified applications',sourceAttempts:results.filter(x=>x.attempted).length,networkAttempts:observed.size,completeInventories:results.filter(x=>x.completeInventory===true&&!x.sharedRouteOf).length,distinctLeads:unique.length,unmatchedLeads:unique.filter(x=>!x.existingUrlMatch).length,graduateSignals:unique.filter(x=>x.possibleGraduatePath).length,localOrNearbySignals:unique.filter(x=>['Genesee County','Nearby'].includes(x.geographySignal)).length,outsideMichiganSignals:unique.filter(x=>x.geographySignal==='outside Michigan').length,qualifyingNewVacancies:0,results};
}
if(require.main===module){const file=process.argv[2],read=p=>JSON.parse(fs.readFileSync(p,'utf8')),b=read(path.join(__dirname,'jobs.json'));const fallback=file?null:read(path.join(__dirname,'source-review.json'));const s=file?read(file):{date:V.localDate(),core:CONFIG.map(x=>({name:x.name,url:fallback.sources.find(a=>a.name===x.name)?.officialUrl})),rotation:[]};run(b,s).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1});}
module.exports={canonical,identity,classifyLinks,geography,CONFIG,sourceTasks,routeKey,inspectRedRoverInventory,inspectFrontlineInventory,frontlineAttachmentKey};
