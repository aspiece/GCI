'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {evaluate}=require('./discovery-detail-review.cjs');
const lead={source:'United Smart Tech (uBreakiFix by Asurion)',titleSignal:'Mobile Repair Technician',url:'https://unitedsmarttech-1.betterteam.com/mobile-repair-technician'};
const sample={status:200,finalUrl:lead.url,headings:[lead.titleSignal],body:'Mobile Repair Technician\nFlint, MI\nHigh school diploma required\nPaid training',controls:[{label:'Apply now',visible:true,enabled:true}]};
test('local evidence queues review, does not approve qualification',()=>{const r=evaluate(lead,sample);assert.equal(r.outcome,'local_evidence_ready_for_review');assert.equal(r.applicationVerified,false);assert(r.qualificationEvidence.length>0);});
test('out of state, unknown geography, generic page or missing Apply cannot qualify',()=>{assert.equal(evaluate(lead,{...sample,body:sample.body.replace('Flint, MI','Dallas, TX')}).outcome,'outside_region');for(const s of [{...sample,body:'High school diploma required'},{...sample,finalUrl:'https://unitedsmarttech-1.betterteam.com/'},{...sample,controls:[]},{...sample,body:sample.body+'\nJob is no longer available'}])assert.equal(evaluate(lead,s).outcome,'requires_research');});
