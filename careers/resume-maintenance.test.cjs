'use strict';
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
const {plan}=require('./resume-maintenance.cjs');
const board=JSON.parse(fs.readFileSync(path.join(__dirname,'jobs.json'),'utf8'));
const now=new Date('2026-12-11T16:20:00Z'),date='2026-12-11';
const sample=structuredClone(board);
const [verified,pending,conflicting,diagnostic]=sample.jobs;
verified.checked=date;verified.applicationVerified=date;verified.lastAttemptedDate=date;verified.verificationStatus='verified';verified.applicationEvidence='official_apply_visible';
pending.verificationStatus='recheck_pending';pending.lastAttemptedDate=date;
const observedAt='2026-12-11T15:00:00Z';
const journal={date,maintenance:{outcomes:{
 [verified.id]:{outcome:'reverified',url:verified.url,observedAt},
 [pending.id]:{outcome:'recheck_pending',url:pending.url,observedAt,previousChecked:pending.checked,previousApplicationVerified:pending.applicationVerified},
 [conflicting.id]:{outcome:'reverified',url:'https://example.invalid/',observedAt},
 [diagnostic.id]:{outcome:'diagnostic_review_pending',url:diagnostic.url,observedAt}
}},publication:{},discovery:{attemptedSources:['example']}};
test('resume skips only an exact current-day committed renewal; every unresolved row remains queued',()=>{
 const p=plan(sample,journal,now);
 assert.equal(p.stored,sample.jobs.length);assert.equal(p.reconciledToday,1);
 assert(!p.vacancyQueue.includes(verified.id));
 for(const j of [pending,conflicting,diagnostic])assert(p.vacancyQueue.includes(j.id));
 assert(p.reconcileBeforePublication.includes(conflicting.id));
 assert(!p.reconcileBeforePublication.includes(diagnostic.id));
 assert.equal(p.vacancyQueue.length,sample.jobs.length-1);
});
test('next Detroit day does not reuse yesterday’s completed or unresolved states',()=>{
 const p=plan(sample,journal,new Date('2026-12-12T05:00:01Z'));
 assert.equal(p.reconciledToday,0);assert.equal(p.vacancyQueue.length,sample.jobs.length);
 assert.equal(p.reconcileBeforePublication.length,0);assert.equal(p.discoverySourcesAlreadyAttempted.length,0);
});
test('missing, future or previous-day observation cannot skip a live vacancy',()=>{
 for(const observedAt of [undefined,'2026-12-11T18:00:00Z','2026-12-10T23:59:00Z']){
  const j=structuredClone(journal);j.maintenance.outcomes[verified.id].observedAt=observedAt;
  assert(plan(sample,j,now).vacancyQueue.includes(verified.id));
 }
});
test('conflicting intended changes are flagged without excluding stored vacancies',()=>{
 const j=structuredClone(journal);j.publication.intendedChanges=[{id:verified.id,proposedRecord:{...verified,title:'uncommitted'}}];
 const p=plan(sample,j,now);assert(p.vacancyQueue.includes(verified.id));assert(p.reconcileBeforePublication.includes(verified.id));
});
