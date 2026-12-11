#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./validation.js');const V=globalThis.CareerValidation;
const CORE=['GISD/GECS','Mid-Michigan Area Public Schools Consortium','Indeed','LinkedIn','GISD Red Rover','GECS Red Rover','GISD official hiring hub','Shiawassee RESD','Shiawassee County Employment Consortium','Lapeer County ISD','Oakland Human Resources Consortium','Livingston ESA','Livingston ESA Application Consortium','Oakland Schools ISD'];
const FOCUS=['apprenticeships/internships/government','education','manufacturing/robotics/automation','healthcare','finance/insurance/professional services','software/cybersecurity/MSPs','automotive/engineering/telecom'];
function planSources(review,now=new Date()){
 if(!Array.isArray(review?.sources)||!review.sources.length)throw Error('Source roster missing');
 const today=V.localDate(now),seen=new Set();
 const sources=review.sources.map(s=>{
  if(typeof s.name!=='string'||!s.name.trim()||seen.has(s.name))throw Error('Duplicate/invalid source name');
  seen.add(s.name);
  const days=V.validDate(s.lastAttemptedDate)&&s.lastAttemptedDate<=today?V.daysAgo(s.lastAttemptedDate,now,today):null;
  const incomplete=s.inventoryScope!=='complete',missingPortal=!s.officialUrl||s.portalDiscoveryNeeded===true;
  // No observed component-level scores are currently stored; use neutral midpoint.
  return {name:s.name,url:s.officialUrl||null,daysSinceAttempt:days,overdue:days===null||days>=7,incomplete,missingPortal,score:50,scoreBasis:'neutral: no documented component scores supplied',alreadyAttemptedToday:days===0};
 });
 const cmp=(a,b)=>(b.daysSinceAttempt??Infinity)===(a.daysSinceAttempt??Infinity)?
  Number(b.incomplete)-Number(a.incomplete)||Number(b.missingPortal)-Number(a.missingPortal)||b.score-a.score||a.name.localeCompare(b.name):
  (a.daysSinceAttempt===null?-1:b.daysSinceAttempt===null?1:b.daysSinceAttempt-a.daysSinceAttempt);
 const core=CORE.map(name=>sources.find(s=>s.name===name)||{name,url:null,missingRosterEntry:true});
 const rotationTarget=Math.ceil(sources.length/7);
 const rotation=sources.filter(s=>!CORE.includes(s.name)&&!s.alreadyAttemptedToday).sort(cmp);
 const weekday=new Date(today+'T12:00:00Z').getUTCDay();
 return {date:today,rosterSize:sources.length,rotationTarget,core,rotation:rotation.slice(0,rotationTarget),remainingRotation:Math.max(0,rotation.length-rotationTarget),overdue:sources.filter(s=>s.overdue).length,missingPortals:sources.filter(s=>s.missingPortal).length,sectorFocus:FOCUS[weekday],order:['vacancy review','core sources','rotation and discovery'],discovery:{graduateAccessibleEffortMinimumFraction:0.5,priorityInventoryTarget:3,geographyFirst:'Genesee County',pathways:['high school/GED','CTE or equivalent documented skills','paid entry training','registered apprenticeship']},attemptedByPlanner:0,completeInventories:0};
}
if(require.main===module)console.log(JSON.stringify(planSources(JSON.parse(fs.readFileSync(path.join(__dirname,'source-review.json'),'utf8'))),null,2));
module.exports={planSources,CORE};
