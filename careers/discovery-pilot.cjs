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
function canonical(href,base,config){
 try{const u=new URL(href,base);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;u.hash='';
 if(config.kind==='redrover'){if(u.hostname!==config.host||!new RegExp('^'+config.inventory+'/opening/\\d+/?$','i').test(u.pathname))return null;u.search='';u.pathname=u.pathname.replace(/\/$/,'');}
 else if(config.kind==='betterteam'){if(u.hostname!==config.host||!/^\/[a-z0-9][a-z0-9-]+\/?$/i.test(u.pathname)||/^\/(?:careers|jobs|apply|contact|about|privacy|terms)\/?$/i.test(u.pathname))return null;u.search='';u.pathname=u.pathname.replace(/\/$/,'');}
 else if(config.kind==='paycor'){if(u.hostname!=='recruitingbypaycor.com'||u.pathname!=='/career/JobIntroduction.action'||!u.searchParams.get('id')||!u.searchParams.get('clientId'))return null;for(const k of [...u.searchParams.keys()])if(!['id','clientId','lang','source'].includes(k))u.searchParams.delete(k);}
 else if(config.kind==='jazzhr'){if(u.hostname!=='gabletek.applytojob.com'||!/^\/apply\/[A-Za-z0-9]+\/[^/]+\/?$/.test(u.pathname))return null;u.search='';}
 else return null;
 return u.href;
 }catch{return null}
}
function identity(url){
 try{const u=new URL(url);if(u.hostname==='jobs.redroverk12.com')return u.hostname+u.pathname.replace(/\/$/,'').toLowerCase();if(u.hostname==='recruitingbypaycor.com')return u.hostname+'|'+u.searchParams.get('clientId')+'|'+u.searchParams.get('id');if(u.hostname==='gabletek.applytojob.com')return u.hostname+'|'+u.pathname.split('/')[2];return u.hostname+u.pathname.replace(/\/$/,'').toLowerCase()}catch{return url}
}
function classifyLinks(links,config,board,base){
 const known=new Set(board.jobs.map(j=>identity(j.url))),seen=new Set(),leads=[];
 for(const a of links){
  const url=canonical(a.href,base,config);if(!url)continue;
  const key=identity(url);if(seen.has(key))continue;seen.add(key);
  const title=String(a.label||'').trim().replace(/\s+/g,' ').slice(0,180);
  const context=String(a.context||'').trim().replace(/\s+/g,' ').slice(0,350);
  if(!title||NONTECH.test(title)||!TECH.test(title+' '+context))continue;
  const geo=geography(context);const possibleGraduatePath=FIRST.test(title)&&!NONTECH.test(title),localSignal=geo.area==='Genesee County'||(config.local&&geo.area==='unknown');
  leads.push({source:config.name,employer:config.employer,url,titleSignal:title,localSignal,locationSignal:geo.location,geographySignal:geo.area,possibleGraduatePath,existingUrlMatch:known.has(key),qualificationStatus:'not reviewed',applicationStatus:'not reviewed',status:'lead_only'});
 }
 return leads.sort((a,b)=>Number(b.localSignal)-Number(a.localSignal)||Number(b.geographySignal==='Nearby')-Number(a.geographySignal==='Nearby')||Number(a.geographySignal==='outside Michigan')-Number(b.geographySignal==='outside Michigan')||Number(b.possibleGraduatePath)-Number(a.possibleGraduatePath)||a.titleSignal.localeCompare(b.titleSignal));
}
async function run(board,roster){
 const {chromium}=require('playwright'),browser=await chromium.launch({headless:true});
 const results=[];
 try{for(const c of CONFIG){
  const source=roster.sources.find(s=>s.name===c.name);
  if(!source?.officialUrl){results.push({name:c.name,attempted:false,outcome:'missing_roster_route',leads:[]});continue}
  let base;try{base=new URL(source.officialUrl);if(base.protocol!=='https:'||base.hostname!==c.host||base.pathname.replace(/\/$/,'')!==c.inventory.replace(/\/$/,''))throw Error('route mismatch')}catch(e){results.push({name:c.name,attempted:false,outcome:'roster_route_mismatch',leads:[]});continue}
  const context=await browser.newContext({acceptDownloads:false});
  try{
   const page=await context.newPage(),response=await page.goto(base.href,{waitUntil:'domcontentloaded',timeout:18000});
   if(response?.status()===200)await page.waitForTimeout(1600);
   const finalUrl=page.url(),u=new URL(finalUrl),status=response?.status()??null;
   if(status!==200||u.hostname!==c.host){results.push({name:c.name,attempted:true,status,finalUrl,observedAt:new Date().toISOString(),outcome:'requires_research',leads:[]});continue}
   const links=await page.evaluate(()=>[...document.querySelectorAll('a[href]')].filter(a=>a.getClientRects().length&&getComputedStyle(a).visibility==='visible').slice(0,700).map(a=>({href:a.href,label:(a.innerText||a.getAttribute('aria-label')||'').trim(),context:(()=>{let best=a.innerText||'';for(let el=a.parentElement,depth=0;el&&depth<5;el=el.parentElement,depth++){const t=(el.innerText||'').trim();if(t.length>500)break;const destinations=new Set([...el.querySelectorAll('a[href]')].map(x=>x.href));if(destinations.size>1)break;if(t.length>best.length)best=t;}return best.slice(0,350)})()})));
   const leads=classifyLinks(links,c,board,finalUrl);
   results.push({name:c.name,attempted:true,status,finalUrl,observedAt:new Date().toISOString(),outcome:'partial_inventory',visibleLinksInspected:links.length,leads});
  }catch(e){results.push({name:c.name,attempted:true,observedAt:new Date().toISOString(),outcome:'blocked_or_failed',error:String(e).slice(0,300),leads:[]})}finally{await context.close()}
 }}finally{await browser.close()}
 const all=results.flatMap(x=>x.leads),unique=[...new Map(all.map(x=>[identity(x.url),x])).values()];
 return {date:V.localDate(),scope:'read-only official source discovery pilot; no verified vacancies or complete inventories claimed',sourceAttempts:results.filter(x=>x.attempted).length,completeInventories:0,distinctLeads:unique.length,unmatchedLeads:unique.filter(x=>!x.existingUrlMatch).length,graduateSignals:unique.filter(x=>x.possibleGraduatePath).length,localOrNearbySignals:unique.filter(x=>['Genesee County','Nearby'].includes(x.geographySignal)).length,outsideMichiganSignals:unique.filter(x=>x.geographySignal==='outside Michigan').length,qualifyingNewVacancies:0,results};
}
if(require.main===module){const b=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8')),s=JSON.parse(fs.readFileSync(path.join(__dirname,'source-review.json'),'utf8'));run(b,s).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1});}
module.exports={canonical,identity,classifyLinks,geography,CONFIG};
