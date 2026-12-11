'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {evaluate}=require('./discovery-detail-review.cjs');
const lead={source:'United Smart Tech (uBreakiFix by Asurion)',titleSignal:'Mobile Repair Technician',url:'https://unitedsmarttech-1.betterteam.com/mobile-repair-technician'};
const sample={status:200,finalUrl:lead.url,headings:[lead.titleSignal],body:'Mobile Repair Technician\nFlint, MI\nHigh school diploma required\nPaid training',controls:[{label:'Apply now',visible:true,enabled:true}]};
test('local evidence queues review, does not approve qualification',()=>{const r=evaluate(lead,sample);assert.equal(r.outcome,'local_evidence_ready_for_review');assert.equal(r.applicationVerified,false);assert(r.qualificationEvidence.length>0);});
test('out of state, unknown geography, generic page or missing Apply cannot qualify',()=>{assert.equal(evaluate(lead,{...sample,body:sample.body.replace('Flint, MI','Dallas, TX')}).outcome,'outside_region');for(const s of [{...sample,body:'High school diploma required'},{...sample,finalUrl:'https://unitedsmarttech-1.betterteam.com/'},{...sample,controls:[]},{...sample,body:sample.body+'\nJob is no longer available'}])assert.equal(evaluate(lead,s).outcome,'requires_research');});

test('remote posting with local recruiting address and out-of-state duties is held',()=>{
 const gecs={source:'GECS Red Rover',titleSignal:'Applications Analyst I',url:'https://jobs.redroverk12.com/org/GECS/opening/219133'};
 const body="Applications Analyst I\nFlint, MI\nThis is a remote position connected to our organization based in Genesee County, Michigan. However, the role is intended to support operations, partnerships, and/or services within the Tennessee region. Preference will be given to candidates who reside within or are otherwise locally connected to the Tennessee area.\nBachelor’s degree preferred.";
 const r=evaluate(gecs,{...sample,headings:[gecs.titleSignal],body,finalUrl:gecs.url});
 assert.equal(r.outcome,'requires_research');
 assert.equal(r.geography.location,null);
 assert.equal(r.worksiteConflict.state,'Tennessee');
 assert.equal(r.applicationVerified,false);
});
test('ordinary local and nationwide remote text are not treated as an out-of-state duty',()=>{
 for(const extra of [
  'We provide remote support to Michigan and Ohio customers.',
  'This is a remote position. Applicants may work anywhere in the United States.',
  'This is a remote position. Our headquarters are in New York.'
 ])assert.equal(evaluate(lead,{...sample,body:sample.body+'\n'+extra}).worksiteConflict,null);
});
