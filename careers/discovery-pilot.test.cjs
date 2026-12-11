'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {canonical,identity,classifyLinks,geography,CONFIG}=require('./discovery-pilot.cjs');
const rr=CONFIG[0],base='https://jobs.redroverk12.com/org/GISD';
test('exact same tenant requisition only',()=>{assert.equal(canonical('/org/GISD/opening/220858?tracking=1',base,rr),base+'/opening/220858');for(const url of ['/org/GECS/opening/220858','/org/GISD','https://example.com/org/GISD/opening/220858','http://jobs.redroverk12.com/org/GISD/opening/1'])assert.equal(canonical(url,base,rr),null);});
test('deduplication and graduate signals do not establish eligibility',()=>{const a={href:'/org/GISD/opening/220858',label:'Network Technician',context:'Flint'};const b={href:'/org/GISD/opening/999999',label:'IT Apprentice',context:'Flint'};const c={href:'/org/GISD/opening/999998',label:'Custodian',context:'Flint'};const result=classifyLinks([a,a,b,c],rr,{jobs:[{url:base+'/opening/220858'}]},base);assert.equal(result.length,2);assert.equal(result.filter(x=>x.existingUrlMatch).length,1);assert(result.every(x=>x.status==='lead_only'&&x.qualificationStatus==='not reviewed'));assert(result.some(x=>x.possibleGraduatePath));});
test('Paycor requisition dedupes despite parameter ordering',()=>{const a='https://recruitingbypaycor.com/career/JobIntroduction.action?clientId=abc&id=def&lang=en',b='https://recruitingbypaycor.com/career/JobIntroduction.action?id=def&clientId=abc';assert.equal(identity(a),identity(b));assert.equal(canonical('https://recruitingbypaycor.com/career/JobIntroduction.action?clientId=abc',a,CONFIG[3]),null);});
test('betterteam and JazzHR generic routes excluded',()=>{assert.equal(canonical('/careers','https://unitedsmarttech-1.betterteam.com/',CONFIG[2]),null);assert.equal(canonical('https://gabletek.applytojob.com/apply/','https://gabletek.com/',CONFIG[4]),null);assert(canonical('https://gabletek.applytojob.com/apply/ABC123/Technical-Trainee','https://gabletek.com/',CONFIG[4]));});

test('distinguish local, nearby, out of state and unknown work locations',()=>{assert.equal(geography('Flint, MI').area,'Genesee County');assert.equal(geography('Auburn Hills, MI').area,'Nearby');assert.equal(geography('Dallas, TX').area,'outside Michigan');assert.equal(geography('Flint').area,'unknown');});
test('instructional titles are not first-job technical leads',()=>{const links=[{href:'/org/GISD/opening/123',label:'Instructor for Equipment Technician',context:'Flint, MI'},{href:'/org/GISD/opening/124',label:'IT Technician',context:'Flint, MI'}];const r=classifyLinks(links,rr,{jobs:[]},base);assert.equal(r.length,1);assert.equal(r[0].geographySignal,'Genesee County');});

const {sourceTasks,routeKey}=require('./discovery-pilot.cjs');
test('mandatory routes run before rotation, with blocked platforms marked for separate review',()=>{
 const core=[{name:'GISD/GECS',url:'https://www.geneseeisd.org/inside-gisd/gisd-jobs'},{name:'GISD official hiring hub',url:'https://www.geneseeisd.org/inside-gisd/gisd-jobs'},{name:'Indeed',url:'https://www.indeed.com/'},{name:'LinkedIn',url:'https://www.linkedin.com/jobs/'},{name:'Shiawassee County Employment Consortium',url:'https://jobs.redroverk12.com/org/1374'}];
 const rows=sourceTasks({core,rotation:[{name:'Miller Industries',url:'https://www.millc.com/careers/'}]});
 assert.deepEqual(rows.map(x=>x.scope),['core','core','core','core','core','rotation']);
 assert.equal(rows[0].url,rows[1].url);
 assert.equal(rows[2].skip,'requires_platform_search');assert.equal(rows[3].skip,'requires_platform_search');
 assert.equal(canonical('/org/1374/opening/55',rows[4].url,rows[4].config),'https://jobs.redroverk12.com/org/1374/opening/55');
 assert.equal(canonical('/org/GECS/opening/55',rows[4].url,rows[4].config),null);
});
test('unknown or modified roster routes are not automatically fetched',()=>{
 const rows=sourceTasks({core:[{name:'Oakland Schools ISD',url:'https://www.applitrack.com/oaklandschools/onlineapp/default.aspx?Category=Technology'},{name:'Livingston ESA',url:'https://example.com/'},{name:'Lapeer County ISD',url:null}],rotation:[{name:'Unrecognized',url:'https://example.org/'}]});
 assert.equal(rows[0].config.kind,'frontline');assert.equal(rows[1].skip,'route_not_supported');assert.equal(rows[2].skip,'missing_roster_route');assert.equal(rows[3].skip,'route_not_supported');
 assert.equal(routeKey('https://example.org:8888/'),null);
});

const {inspectRedRoverInventory}=require('./discovery-pilot.cjs');
test('Red Rover full inventory requires exact distinct tenant links for every advertised public card',()=>{
 const good={href:'/org/GISD/opening/220858',postingId:'220858',label:'Network Technician',context:'Flint, MI'};
 const good2={href:'/org/GISD/opening/221001',postingId:'221001',label:'IT Apprentice',context:'Flint, MI'};
 const s={advertised:2,cards:[good,good2],loading:false,hasMore:false};
 assert.equal(inspectRedRoverInventory(s,rr,base).completeInventory,true);
 for(const bad of [{advertised:null},{cards:[]},{cards:[good,good]},{hasMore:true},{loading:true},{cards:[good,{...good2,href:'/org/GECS/opening/221001'}]},{cards:[good,{...good2,postingId:'221002'}]},{cards:[good,{...good2,label:'Apply Now'}]}]){
  assert.equal(inspectRedRoverInventory({...s,...bad},rr,base).completeInventory,false);
 }
 assert.equal(inspectRedRoverInventory({advertised:0,cards:[],hasMore:false,loading:false},rr,base).completeInventory,false);
});

test('Red Rover accepts an omitted printed number only with one unambiguous same-tenant detail link',()=>{
 const link={href:'/org/GISD/opening/220858',label:'Network Technician'};
 const other={href:'/org/GISD/opening/221001',label:'Second vacancy'};
 const run=card=>inspectRedRoverInventory({advertised:1,cards:[card],loading:false,hasMore:false},rr,base);
 const yes=run({candidates:[link],context:'Flint, MI'});
 assert.equal(yes.completeInventory,true);
 assert.equal(yes.links[0].postingId,'220858');
 assert.equal(yes.links[0].identitySource,'unique_same_tenant_link');
 for(const bad of [
  {candidates:[{...link,href:'/org/GECS/opening/220858'}]},
  {candidates:[{...link,href:'https://example.org/org/GISD/opening/220858'}]},
  {candidates:[link,other]},
  {candidates:[link],postingId:'221001'},
  {candidates:[{...link,label:'Apply Now'}]}
 ])assert.equal(run(bad).completeInventory,false);
});

test('Frontline matches exact tenant job links and scopes complete results to Technology',()=>{
 const {inspectFrontlineInventory}=require('./discovery-pilot.cjs');
 const [s]=sourceTasks({core:[{name:'Mid-Michigan Area Public Schools Consortium',url:'https://www.applitrack.com/gcaps/onlineapp/default.aspx'}]});
 assert.equal(new URL(s.url).searchParams.get('category'),'Technology');assert.equal(new URL(s.url).pathname,'/gcaps/onlineapp/jobpostings/view.asp');
 const match='https://www.applitrack.com/gcaps/OnlineApp/JobPostings/view.asp?Category=Technology&AppliTrackJobId=34653_100&tracking=ignore';
 const row={id:'34653',title:'Computer Lab Manager',context:'Flushing, MI',links:[match,'https://www.applitrack.com/lesa/OnlineApp/JobPostings/view.asp?AppliTrackJobId=34653_100','https://www.applitrack.com/gcaps/onlineapp/default.aspx']};
 const page={technologyHeader:true,advertised:1,cards:[row],hasMore:false};
 const r=inspectFrontlineInventory(page,s.config,s.url);assert.equal(r.links.length,1);assert.equal(r.categoryComplete,true);assert(!r.links[0].href.includes('tracking='));
 for(const bad of [{technologyHeader:false},{advertised:0,cards:[]},{advertised:2},{hasMore:true},{cards:[{...row,id:'34652'}]},{cards:[{...row,links:[match+'&AppliTrackJobId=OTHER']}] }])assert.equal(inspectFrontlineInventory({...page,...bad},s.config,s.url).categoryComplete,false);
});
test('distinct Indeed openings and Frontline attachments never share a URL identity',()=>{
 const i='https://www.indeed.com/viewjob?jk=41b3fad85bdc6ad1',j='https://www.indeed.com/viewjob?jk=a36dfe6674970e21';
 assert.notEqual(identity(i),identity(j));assert.equal(identity(i),identity(i+'&from=search'));
 const p='https://www.applitrack.com/gcaps/onlineapp/1BrowseFile.aspx?id=570264',q='https://www.applitrack.com/gcaps/onlineapp/1BrowseFile.aspx?id=570265';
 assert.notEqual(identity(p),identity(q));assert.equal(identity(p),identity(p+'&ref=public'));
 assert.notEqual(identity(p),identity(p.replace('/gcaps/','/lesa/')));
 assert.equal(identity('https://www.linkedin.com/jobs/view/technical-role-12345678/?trk=sample'),identity('https://www.linkedin.com/jobs/view/12345678/'));
});
test('Frontline confirms a duplicate only with an unshared official attachment and matching district and title',()=>{
 const {inspectFrontlineInventory,frontlineAttachmentKey}=require('./discovery-pilot.cjs');
 const [s]=sourceTasks({core:[{name:'Mid-Michigan Area Public Schools Consortium',url:'https://www.applitrack.com/gcaps/onlineapp/default.aspx'}]});
 const pdf='https://www.applitrack.com/gcaps/onlineapp/1BrowseFile.aspx?id=570264';
 const board={jobs:[{id:'job-17t4xe9',title:'Computer Lab Manager',employer:'Flushing Community Schools',url:pdf}]};
 const make=(id,district)=>({id,title:'Computer Lab Manager',context:'Flushing, MI',district,links:[pdf,'https://www.applitrack.com/gcaps/OnlineApp/JobPostings/view.asp?AppliTrackJobId='+id]});
 const run=cards=>classifyLinks(inspectFrontlineInventory({cards},s.config,s.url).links,s.config,board,s.url);
 const exact=run([make('34653','Flushing Community Schools')])[0];
 assert.equal(exact.existingJobId,'job-17t4xe9');assert.equal(exact.existingUrlMatch,true);
 for(const xs of [[make('34653','Different District')],[make('34653','Flushing Community Schools'),make('34654','Flushing Community Schools')]]){
  assert(run(xs).every(l=>!l.existingUrlMatch&&l.duplicateBasis==='possible_same_vacancy'));
 }
 assert.equal(frontlineAttachmentKey(pdf,'lesa'),null);
});
test('same title and employer on a different platform is a possible duplicate, not a suppression',()=>{
 const c=CONFIG[1],base='https://jobs.redroverk12.com/org/GECS';
 const board={jobs:[{id:'known',title:'PC/Equipment Support Technician',employer:c.employer,url:'https://www.indeed.com/viewjob?jk=a36dfe6674970e21'}]};
 const [l]=classifyLinks([{href:base+'/opening/216073',label:'PC/Equipment Support Technician',context:'Flint, MI'}],c,board,base);
 assert.equal(l.existingUrlMatch,false);assert.deepEqual(l.possibleDuplicateJobIds,['known']);
});
