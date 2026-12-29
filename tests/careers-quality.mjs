// Dependency-free Node.js regression suite for the Careers data and search modules.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const paths=['validation','search','render','storage','sharing'];
const root=vm.createContext({URL,URLSearchParams,Intl});
for(const name of paths)vm.runInContext(await read('careers/'+name+'.js'),root,{filename:name+'.js'});
const V=root.CareerValidation,S=root.CareerSearch;
const board=JSON.parse(await read('careers/jobs.json'));
const now=new Date(board.updatedAt);
const baseline=board.jobs[0];

test('Stored data has valid schema, IDs and destinations; previously verified stale records stay visible for recheck',()=>{
  const result=V.validateBoard(board,now);
  assert.equal(result.fatal,null);
  assert.equal(result.errors.length,0,JSON.stringify(result.errors));
  assert.equal(result.jobs.length,board.jobs.length);
  assert.equal(new Set(result.jobs.map(V.jobId)).size,board.jobs.length);
  const visible=S.activeJobs(result.jobs,now);
  const expected=result.jobs.filter(j=>{
    const age=d=>(Date.parse(V.localDate(now))-Date.parse(d))/86400000;
    const a=age(j.checked),b=age(j.applicationVerified);
    return j.status==='active'&&Number.isFinite(a)&&a>=0&&Number.isFinite(b)&&b>=0&&(j.applicationEvidence!=='legacy_review_recorded'||(a<7&&b<7))&&(!j.deadline||j.deadline>=V.localDate(now))&&(!j.deadlineAt||Date.parse(j.deadlineAt)>now.getTime());
  });
  assert.deepEqual(visible.map(j=>j.id),expected.map(j=>j.id));
  const staleDate=new Date(Date.parse(V.localDate(now))-7*86400000).toISOString().slice(0,10);
  const stale={...baseline,checked:staleDate,applicationVerified:staleDate,verificationStatus:'recheck_pending'};
  const retained=V.validateBoard({...board,jobs:[stale]},now);
  assert.equal(retained.errors.length,0);
  assert.equal(retained.jobs.length,1);
  assert.equal(S.activeJobs(retained.jobs,now).length,1);
  assert.equal(V.isCurrent(stale,now),false);
  assert.equal(V.needsAvailabilityCheck(stale,now),true);
  assert.equal(S.activeJobs([{...stale,status:'closed'}],now).length,0);
  assert.equal(S.activeJobs([{...stale,deadlineAt:new Date(now.getTime()-1).toISOString()}],now).length,0);
  assert.equal(S.activeJobs([{...stale,applicationEvidence:'legacy_review_recorded'}],now).length,0);
});

test('Permanent IDs survive title and location changes',()=>{
  assert.equal(V.jobId({...baseline,title:'Corrected title',location:'Corrected location'}),baseline.id);
});

test('Malformed, duplicate, unsafe and mismatched records are rejected',()=>{
  const bad=[
    {...baseline,features:'Training provided'},
    {...baseline,url:'https://unapproved.invalid/job/1'},
    {...baseline,url:'https://user:pass@jobs.spectrum.com/job/1'},
    {...baseline,url:'https://jobs.spectrum.com/careers'},
    {...baseline,url:'https://jobs.spectrum.com:444/job/1'},
    {...baseline,url:'https://jobs.spectrum.com/job/%2e%2e/redirect'},
    {...baseline,source:'Indeed',url:'https://jobs.spectrum.com/job/1'},
    {...baseline,applicationEvidence:undefined}
  ];
  for(const record of bad)assert.ok(V.validateJob(record,board.approvedHosts,now).length>0,JSON.stringify(record));
  const mixed=V.validateBoard({...board,jobs:[...board.jobs,baseline,{bad:true}]},now);
  assert.equal(mixed.jobs.length,board.jobs.length);assert.equal(mixed.errors.length,2);
});

test('Michigan deadlines and freshness remain correct across daylight saving',()=>{
  for(const [date,iso] of [['2026-11-30','2026-12-01T05:00:00Z'],['2026-07-04','2026-07-05T04:00:00Z'],['2026-03-08','2026-03-09T04:00:00Z'],['2026-11-01','2026-11-02T05:00:00Z']])assert.equal(V.deadlineOrder({deadline:date}),Date.parse(iso));
  const job={...baseline,checked:'2026-11-28',applicationVerified:'2026-11-28',deadline:'2026-11-30'};
  assert.ok(V.isCurrent(job,new Date('2026-12-01T04:59:59Z')));
  assert.ok(!V.isCurrent(job,new Date('2026-12-01T05:00:00Z')));
  assert.ok(!V.isCurrent({...job,deadline:undefined},new Date('2026-12-05T05:00:00Z')));
});

test('Search paths, filters, saved jobs, shared job and pagination',()=>{
  const rows=S.activeJobs(board.jobs,now);
  const first=S.filterJobs(rows,{pathChoice:'first'},now);
  assert.ok(first.every(j=>(j.level.startsWith('Entry level')||j.level==='Early career')&&((j.eligibility||[]).includes('High school graduates')||(j.qualifications?.pathwayHints||[]).includes('first'))));
  assert.ok(!first.some(j=>j.level==='Student'||j.level==='Experienced'));
  const candidate={...baseline,level:'Entry level – Skills required',eligibility:[],qualifications:{...baseline.qualifications,pathwayHints:['cte'],pathwayBasis:'Documented technical skills; check requirements'}};
  assert.ok(S.pathwayMatch(candidate,'cte'));
  assert.ok(!S.pathwayMatch(candidate,'first'));
  const graduate={...candidate,level:'Early career',eligibility:['College graduates']};
  assert.ok(S.pathwayMatch(graduate,'graduate'));
  const college=S.filterJobs(rows,{pathChoice:'college'},now);
  assert.ok(college.every(j=>j.level==='Student'||['Internship','Student / work-study'].includes(j.type)));
  assert.equal(S.filterJobs(rows,{sharedId:baseline.id,q:'no match'},now)[0].id,baseline.id);
  assert.equal(S.filterJobs(rows,{savedOnly:true,saved:new Set([baseline.id])},now).length,1);
  assert.ok(S.filterJobs(rows,{q:baseline.employer.toLowerCase()},now).some(j=>j.id===baseline.id));
  assert.equal(S.paginate(Array.from({length:105},(_,i)=>i),1).rows.length,40);
  assert.equal(S.paginate(Array.from({length:105},(_,i)=>i),3).rows.length,25);
  assert.equal(S.paginate([],99).page,1);
});

test('Saved-job storage handles corrupt or denied storage',()=>{
  const storage=root.CareerStorage;
  assert.equal(storage.load({getItem:()=>'{bad'}).size,0);
  assert.equal(storage.load({getItem:()=>JSON.stringify([baseline.id,'bad'])}).size,1);
  assert.equal(storage.persist({setItem(){throw Error('denied')}},new Set()),false);
  assert.equal(storage.clear({removeItem(){throw Error('denied')}}),false);
});

test('All local shell dependencies exist and job JSON is excluded from cache',async()=>{
  const html=await read('careers.html'),sw=await read('careers-sw.js');
  assert.ok(!/<style(?:\s|>)/.test(html));
  assert.ok(!/<script(?:\s[^>]*)?>\s*[^<\s]/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,"")));
  assert.ok(html.includes("script-src 'self'"));
  assert.ok(html.includes("style-src 'self'"));
  assert.ok(!html.includes("'unsafe-inline'"));
  for(const match of html.matchAll(/<script src="([^"]+)"/g)){
    assert.ok(sw.includes("'"+match[1]+"'"),match[1]+' must be in the offline shell');
    await read(match[1].split('?')[0]);
  }
  // The versioned stylesheet link and the precache entry must agree exactly.
  const careerStyles=[...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)]
    .map(match=>match[1]).filter(href=>href.split('?')[0]==='careers/careers.css');
  assert.equal(careerStyles.length,1,'Expected one Careers stylesheet link');
  const [careerStylesHref]=careerStyles;
  assert.match(careerStylesHref,/^careers\/careers\.css\?v=\d{8}-[a-z0-9-]+$/,'Careers stylesheet must include a dated asset version');
  const shellAssets=sw.match(/const ASSETS=\[([^\]]*)\]/);
  assert.ok(shellAssets,'Expected explicit offline shell asset list');
  const cachedCareerStyles=[...shellAssets[1].matchAll(/'([^']+)'/g)]
    .map(match=>match[1]).filter(href=>href.split('?')[0]==='careers/careers.css');
  assert.deepEqual(cachedCareerStyles,[careerStylesHref],'Offline shell must cache the exact current Careers stylesheet URL once');
  await read(careerStylesHref.split('?')[0]);
  assert.ok(!sw.includes("'careers/jobs.json'"));
  new vm.Script(await read('careers/app.js'));
  new vm.Script(sw);
});

test('Synthetic 1000-record workload validates and filters without dropping jobs',()=>{
  const sample={...board,jobs:Array.from({length:1000},(_,i)=>({...baseline,id:'job-benchmark-'+i,title:'Benchmark '+i,url:baseline.source==='Indeed'?'https://www.indeed.com/viewjob?jk='+i.toString(16).padStart(16,'0'):baseline.url+(baseline.url.includes('?')?'&':'?')+'benchmark='+i}))};
  const start=performance.now(),validated=V.validateBoard(sample,now),validationMs=performance.now()-start;
  assert.equal(validated.errors.length,0);assert.equal(validated.jobs.length,1000);
  const filterStart=performance.now(),active=S.activeJobs(validated.jobs,now),filtered=S.filterJobs(active,{q:'benchmark'},now),filterMs=performance.now()-filterStart;
  assert.equal(filtered.length,1000);assert.equal(S.paginate(filtered,1).rows.length,40);
  console.log('Diagnostic (not a pass/fail timing threshold):', {validationMs,filterMs,rows:1000});
});
