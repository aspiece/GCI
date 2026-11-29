// Dependency-free validation regression suite; run node --test tests/careers-validation.mjs.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../careers/validation.js',import.meta.url),'utf8');
const V=new Function('globalThis',code+'\nreturn globalThis.CareerValidation')({});
const now=new Date('2026-11-28T22:00:00Z');
const registry={'Example Employer':['careers.example.com']};
const base={id:'job-test-001',title:'Support Technician',employer:'Example Employer',location:'Flint, MI',area:'Genesee County',category:'IT support',type:'Full-time',level:'Entry level',pay:'Pay not disclosed',description:'Support computers.',url:'https://careers.example.com/jobs/123',source:'Employer posting',checked:'2026-11-28',added:'2026-11-28',experience:'Training provided.',education:'High school diploma.',certifications:[],status:'active',applicationMethod:'Employer application portal',applicationVerified:'2026-11-28',verificationStatus:'verified',applicationEvidence:'official_apply_visible',eligibility:['High school graduates'],features:['Training provided']};
const board={schemaVersion:2,approvedHosts:registry,updated:'2026-11-28',updatedAt:'2026-11-28T17:00:00Z',jobs:[base]};
test('Current production data validates at its recorded timestamp',async()=>{
  const data=JSON.parse(await readFile(new URL('../careers/jobs.json',import.meta.url),'utf8'));
  const result=V.validateBoard(data,new Date(Date.parse(data.updatedAt)+1000));
  assert.equal(result.fatal,null);assert.deepEqual(result.errors,[]);assert.equal(result.jobs.length,data.jobs.length);
  assert.ok(result.jobs.every(j=>V.isCurrent(j,new Date(data.updatedAt))));
});
test('Stable IDs survive corrections',()=>{assert.equal(V.jobId({...base,title:'Corrected title',location:'Fenton, MI'}),base.id)});
test('Valid board and malformed record isolation',()=>{const result=V.validateBoard({...board,jobs:[base,null,{...base,id:'job-bad',features:'Training provided'}]},now);assert.equal(result.fatal,null);assert.equal(result.jobs.length,1);assert.equal(result.errors.length,2)});
test('Duplicate ID, URL and vacancy rejected',()=>{for(const bad of [{...base,title:'New title',url:'https://careers.example.com/jobs/234'},{...base,id:'job-test-002',title:'New title'},{...base,id:'job-test-002',url:'https://careers.example.com/jobs/234'}])assert.equal(V.validateBoard({...board,jobs:[base,bad]},now).errors.length,1)});
test('Unsafe or generic URL rejected by native and restricted parsers',()=>{
  const restricted=new Function('URL','globalThis',code+'\nreturn globalThis.CareerValidation')(undefined,{});
  for(const v of [V,restricted])for(const url of ['http://careers.example.com/jobs/123','https://evil.invalid/jobs/123','https://careers.example.com@evil.invalid/jobs/123','https://user:pass@careers.example.com/jobs/123','https://careers.example.com:443/jobs/123','https://careers.example.com/jobs','https://careers.example.com/jobs/../careers','https://careers.example.com/jobs/%2e%2e/careers','https://bit.ly/123','https://careers.example.com/jobs/123#fragment','https://careers.example.com\\@evil.invalid/jobs/123'])assert.ok(v.validateJob({...base,url},registry,now).length>0,url);
});
test('Canonical Indeed and LinkedIn source/application match',()=>{
  const p={...base,source:'Indeed',applicationMethod:'Indeed application',verificationStatus:'platform_listed',applicationEvidence:'platform_apply_visible',url:'https://www.indeed.com/viewjob?jk=1234567890abcdef'};
  assert.deepEqual(V.validateJob(p,registry,now),[]);
  assert.ok(V.validateJob({...p,url:p.url+'&tracking=1'},registry,now).length);
  assert.ok(V.validateJob({...p,source:'LinkedIn'},registry,now).length);
  assert.deepEqual(V.validateJob({...p,source:'LinkedIn',applicationMethod:'LinkedIn application',url:'https://www.linkedin.com/jobs/view/1234567890'},registry,now),[]);
});
test('Reject missing evidence, future dates and invalid enum values',()=>{for(const bad of [{...base,applicationEvidence:undefined},{...base,checked:'2026-11-29'},{...base,type:'Maybe'},{...base,certifications:'A+'},{...base,deadline:'2026-02-30'}])assert.ok(V.validateJob(bad,registry,now).length)});
test('Seven-day grace, local deadlines and exact deadlines',()=>{
  assert.equal(V.isCurrent({...base,checked:'2026-11-21'},now),false);
  assert.equal(V.isCurrent({...base,applicationVerified:'2026-11-21'},now),false);
  assert.equal(V.isCurrent({...base,checked:'2026-11-22',verificationStatus:'recheck_pending'},now),true);
  const dated={...base,deadline:'2026-11-28'};
  assert.equal(V.isCurrent(dated,new Date('2026-11-29T04:59:59Z')),true);
  assert.equal(V.isCurrent(dated,new Date('2026-11-29T05:00:00Z')),false);
  assert.equal(V.isCurrent({...base,deadlineAt:now.toISOString()},now),false);
  for(const [d,t] of [['2026-11-30','2026-12-01T05:00:00Z'],['2026-07-04','2026-07-05T04:00:00Z'],['2026-03-08','2026-03-09T04:00:00Z'],['2026-11-01','2026-11-02T05:00:00Z']])assert.equal(V.deadlineOrder({deadline:d}),Date.parse(t));
});
