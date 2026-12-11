'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {recipe,sameRoute,evaluate}=require('./browser-evidence-adapters.cjs');
const b=JSON.parse(fs.readFileSync(require.resolve('./jobs.json'),'utf8')),pay=b.jobs.find(x=>x.id==='job-1empwh8'),bw=b.jobs.find(x=>x.id==='job-bw-r2026-4385'),rr=b.jobs.find(x=>x.id==='job-gisd-rr-220858');
const sample=(j,extra={})=>({status:200,finalUrl:j.url,headings:[j.title],body:[j.title,j.employer,j.location,'Qualifications: technical experience'].join('\n'),controls:[{label:'Apply for this Position',visible:true,enabled:true}],...extra});
test('Paycor exact client and requisition route plus visible Apply',()=>{const r=recipe(pay),x=evaluate(pay,r,sample(pay));assert.equal(x.outcome,'posting_and_apply_evidence_ready_for_review');assert.equal(x.applicationVerified,false);assert(x.qualificationReviewRequired);assert.equal(sameRoute(r,pay.url.replace(r.req,'different')),false);});
test('generic shell or hidden/disabled Apply fails',()=>{const r=recipe(pay);for(const snapshot of [sample(pay,{body:'Apply now',headings:[]}),sample(pay,{controls:[{label:'Apply now',visible:false,enabled:true}]}),sample(pay,{controls:[{label:'Apply now',visible:true,enabled:false}]})])assert.equal(evaluate(pay,r,snapshot).outcome,'requires_research');});
test('BorgWarner requires exact requisition in detail and employer-specific Workday link',()=>{const r=recipe(bw),s=sample(bw,{body:[bw.title,bw.employer,bw.location,r.req].join('\n'),controls:[{label:'Apply',visible:true,enabled:true,href:'https://borgwarner.wd5.myworkdayjobs.com/BorgWarner_Careers/job/Auburn-Hills/Software-Test-Intern_'+r.req+'/apply'}]});assert.equal(evaluate(bw,r,s).outcome,'posting_and_apply_evidence_ready_for_review');s.controls[0].href='https://borgwarner.wd5.myworkdayjobs.com/BorgWarner_Careers/job/other';assert.equal(evaluate(bw,r,s).outcome,'requires_research');});
test('Red Rover exact opening required, no generic portal or closure',()=>{const r=recipe(rr),s=sample(rr);assert.equal(evaluate(rr,r,s).outcome,'posting_and_apply_evidence_ready_for_review');assert.equal(evaluate(rr,r,{...s,finalUrl:'https://jobs.redroverk12.com/org/GISD'}).outcome,'requires_research');assert.equal(evaluate(rr,r,{...s,body:s.body+'\nThis position is closed'}).outcome,'requires_research');});
test('Frontline notice never accepted without independent current inventory',()=>{const j=b.jobs.find(x=>x.id==='job-17t4xe9');assert.equal(evaluate(j,recipe(j),sample(j)).outcome,'requires_research');});

test('Betterteam recognizes split employer branding on the exact vacancy',()=>{
 const j={title:'Retail Technician',location:'Flint, MI',employer:'United Smart Tech (uBreakiFix by Asurion)',url:'https://unitedsmarttech-1.betterteam.com/test-role'};
 const s=sample(j,{body:[j.title,'United Smart Tech','Flint, Michigan','uBreakiFix by Asurion'].join('\n')});
 assert.equal(evaluate(j,recipe(j),s).outcome,'posting_and_apply_evidence_ready_for_review');
 assert.equal(evaluate(j,recipe(j),{...s,body:s.body.replace('United Smart Tech','Different Company')}).outcome,'requires_research');
});
test('Lear recognizes exact employer page title and stylized Apply label',()=>{
 const j={title:'Site IT Support Analyst I',location:'Auburn Hills, MI',employer:'Lear Corporation',url:'https://jobs.lear.com/job/example/1455696733/'};
 const s=sample(j,{body:'Site IT Support Analyst I\nAuburn Hills, Michigan',pageTitle:'Site IT Support Analyst I Job Details | Lear Corporation',controls:[{label:'Apply now »',visible:true,enabled:true}]});
 assert.equal(evaluate(j,recipe(j),s).outcome,'posting_and_apply_evidence_ready_for_review');
 assert.equal(evaluate(j,recipe(j),{...s,pageTitle:'Another Company'}).outcome,'requires_research');
});
test('GM requires the same requisition in the posting and official Workday destination',()=>{
 const j={title:'IT Site Support Engineer',location:'Flint, MI',employer:'General Motors',url:'https://search-careers.gm.com/en/jobs/jr-202624899/it-site-support-engineer/'};
 const s=sample(j,{controls:[{label:'Apply Now',visible:true,enabled:true,href:'https://generalmotors.wd5.myworkdayjobs.com/Careers_GM/job/Flint/IT-Site-Support-Engineer_JR-202624899/apply'}]});
 s.body+='\nJob Requisition JR-202624899';
 assert.equal(evaluate(j,recipe(j),s).outcome,'posting_and_apply_evidence_ready_for_review');
 assert.equal(evaluate(j,recipe(j),{...s,status:429}).outcome,'requires_research');
 assert.equal(evaluate(j,recipe(j),{...s,controls:[{...s.controls[0],href:s.controls[0].href.replace('JR-202624899','JR-999')}]}).outcome,'requires_research');
});
test('JazzHR embedded form must be visible, enabled and bound to the exact job',()=>{
 const j={title:'Robot Programmer Trainee',location:'Troy, MI',employer:'GableTek',url:'https://gabletek.applytojob.com/apply/BdIhyxeHwy/Robot-Programmer-Trainee'};
 const control={label:'Submit Application',embeddedApplicationForm:true,formTarget:j.url,visible:true,enabled:true};
 const s=sample(j,{controls:[control]});
 const ok=evaluate(j,recipe(j),s);
 assert.equal(ok.outcome,'posting_and_apply_evidence_ready_for_review');
 assert.equal(ok.applicationVerified,false);
 for(const bad of [{...control,embeddedApplicationForm:false},{...control,visible:false},{...control,formTarget:j.url.replace('BdIhyxeHwy','OtherId')}])assert.equal(evaluate(j,recipe(j),{...s,controls:[bad]}).outcome,'requires_research');
});
test('Rate limit keeps the listing unresolved and drops transient redirect parameters',async()=>{
 const {inspect}=require('./browser-evidence-adapters.cjs');
 const j={id:'example',url:'https://search-careers.gm.com/en/jobs/jr-202624899/it-site-support-engineer/'};
 const page={goto:async()=>({status:()=>429}),url:()=>j.url+'?challenge=temporary'};
 const result=await inspect(page,j,recipe(j));
 assert.equal(result.outcome,'requires_research');
 assert.equal(result.applicationVerified,false);
 assert.equal(result.finalUrl,j.url);
});
