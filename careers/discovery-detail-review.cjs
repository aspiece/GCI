#!/usr/bin/env node
'use strict';
// Gather individual public posting evidence for unmatched discovery leads.
// No applications, no inferred eligibility, no production mutations.
const fs=require('node:fs');
const {canonical,identity,geography,CONFIG}=require('./discovery-pilot.cjs');
const clean=s=>String(s||'').trim().replace(/\s+/g,' ');
const norm=s=>clean(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const NON_MI_STATES='Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming';
const namedState=new RegExp('\\b(?:'+NON_MI_STATES+')\\b','i');
const regionClues=/\b(?:support (?:operations|partnerships|services)|(?:cover|serve|support) (?:the |our )?(?:market|region|territory|district)|(?:work|based|located|report) (?:in|within)|resid(?:e|ence|ing)|locally connected|(?:market|region|territory) (?:based|residen))\b/i;
function locationConflict(body){
 const text=clean(body);
 // A recruiting address is not the worksite when the employer says the job is
 // remote and explicitly ties its work or applicant proximity to another state.
 const remote=/\b(?:remote (?:position|role|job|opportunity)|work remotely|(?:fully|100%) remote|(?:position|role|job) is remote)\b/i.test(text);
 if(!remote)return null;
 const spans=text.split(/(?<=[.;!?])\s+/);
 for(const s of spans){
  const clue=s.match(regionClues);
  if(!clue)continue;
  const after=s.slice(clue.index+clue[0].length,clue.index+clue[0].length+200);
  const state=after.match(namedState);
  if(state)return {reason:'remote_role_mentions_out_of_state_work_or_candidate_region',state:state[0]};
 }
 return null;
}
function evaluate(lead,snapshot){
 const lines=(snapshot.body||'').split('\n').map(clean).filter(Boolean);
 const titleMatch=(snapshot.headings||[]).some(x=>norm(x)===norm(lead.titleSignal));
 // Dedicated location labels take precedence over prose. Multiple locations remain unresolved.
 const locationLines=lines.filter(x=>x.length<=100&&/\b(?:MI|Michigan|[A-Z]{2})\b/.test(x)&&geography(x).area!=='unknown');
 const explicit=locationLines.map(x=>geography(x));
 const distinct=[...new Set(explicit.map(x=>x.area+'|'+(x.location||'')))];
 const worksiteConflict=locationConflict(snapshot.body||'');
 const geo=worksiteConflict?{area:'worksite_requires_review',location:null}:distinct.length===1?explicit[0]:{area:'unknown',location:null};
 const applies=(snapshot.controls||[]).filter(x=>x.visible&&x.enabled&&/^(?:apply|apply now|apply for (?:this|the) (?:job|position)|apply online)$/i.test(clean(x.label)));
 const closure=/\b(?:no longer accepting applications|position (?:is|has been) closed|job has expired|job is no longer available)\b/i.test(snapshot.body||'');
 const qualifications=lines.filter(x=>/experience|qualification|requirement|degree|certification|high school|GED|training|apprentice|diploma|years|pay|salary|hourly|deadline|closing date/i.test(x)&&!/@|https?:|(?:\b\d{3}[-. ]\d{3}[-. ]\d{4}\b)/i.test(x)).slice(0,24).map(x=>x.slice(0,350));
 const config=CONFIG.find(x=>x.name===lead.source);
 const final=config&&canonical(snapshot.finalUrl,lead.url,config);
 const exact=!!final&&identity(final)===identity(lead.url);
 const outcome=geo.area==='outside Michigan'&&exact&&titleMatch?'outside_region':snapshot.status===200&&exact&&titleMatch&&applies.length&&!closure&&['Genesee County','Nearby'].includes(geo.area)&&qualifications.length?'local_evidence_ready_for_review':'requires_research';
 return {outcome,exact,titleMatch,geography:geo,worksiteConflict,visibleApply:applies.length>0,closureSignal:closure,qualificationEvidence:outcome==='local_evidence_ready_for_review'?qualifications:[],applicationVerified:false};
}
async function run(discovery,board,{limit=20}={}){
 const known=new Set(board.jobs.map(j=>identity(j.url))),seen=new Set(),leads=[];
 for(const x of discovery.results.flatMap(r=>r.leads||[])){
  const c=CONFIG.find(y=>y.name===x.source);
  if(x.existingUrlMatch||!c||!canonical(x.url,x.url,c)||known.has(identity(x.url))||seen.has(identity(x.url))||x.geographySignal==='outside Michigan')continue;
  seen.add(identity(x.url));leads.push(x);
 }
 const priority=x=>x.geographySignal==='Genesee County'?0:x.geographySignal==='Nearby'?1:x.possibleGraduatePath?2:3;
 leads.sort((a,b)=>priority(a)-priority(b)||a.url.localeCompare(b.url));
 const {chromium}=require('playwright'),browser=await chromium.launch({headless:true}),results=[];
 try{for(const lead of leads.slice(0,limit)){
  const ctx=await browser.newContext({acceptDownloads:false});
  try{
   const page=await ctx.newPage(),response=await page.goto(lead.url,{waitUntil:'domcontentloaded',timeout:15000});
   if(response?.status()===200)await page.waitForTimeout(600);
   const snapshot=await page.evaluate(()=>{
    const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
    return {body:(document.body?.innerText||'').slice(0,60000),headings:[...document.querySelectorAll('h1,h2,[role=heading]')].filter(visible).map(e=>e.innerText),controls:[...document.querySelectorAll('a[href],button,input[type=submit],[role=button]')].filter(visible).map(e=>({label:e.innerText||e.value||e.getAttribute('aria-label')||'',visible:true,enabled:!e.disabled&&e.getAttribute('aria-disabled')!=='true'}))};
   });
   results.push({url:lead.url,source:lead.source,title:lead.titleSignal,observedAt:new Date().toISOString(),attempted:true,...evaluate(lead,{...snapshot,status:response?.status(),finalUrl:page.url()})});
  }catch(e){results.push({url:lead.url,source:lead.source,title:lead.titleSignal,observedAt:new Date().toISOString(),attempted:true,outcome:'requires_research',error:String(e).slice(0,250),applicationVerified:false})}finally{await ctx.close()}
 }}finally{await browser.close()}
 return {scope:'individual discovery evidence only; no qualification approval or publication',attempted:results.length,remaining:leads.length-results.length,localReady:results.filter(x=>x.outcome==='local_evidence_ready_for_review').length,outsideRegion:results.filter(x=>x.outcome==='outside_region').length,worksiteNeedsReview:results.filter(x=>!!x.worksiteConflict).length,results};
}
if(require.main===module){const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),b=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));run(d,b).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1});}
module.exports={evaluate,locationConflict};
