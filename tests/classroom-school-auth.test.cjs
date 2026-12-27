const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('apps-script/classroom-dashboard/Code.gs','utf8');
function sandbox(email){
 const calls=[];const out={text:'',setTitle(){return this;},addMetaTag(){return this;}};
 const ctx=vm.createContext({Session:{getActiveUser:()=>({getEmail:()=>email})},HtmlService:{createHtmlOutput:s=>{out.text=s;return out;}},UrlFetchApp:{fetch:()=>{calls.push('template');return {getResponseCode:()=>200,getContentText:()=>'<html><head></head><body id="classroom-assignments"></body></html>'};}},ScriptApp:{getService:()=>({getUrl:()=> 'https://script.google.com/test'})},PropertiesService:{getScriptProperties:()=>{calls.push('properties');return {getProperty:()=>null};}},console});vm.runInContext(source,ctx);return {ctx,calls,out};
}
test('only exact school domains may render the classroom and access summaries',()=>{
 for(const email of ['', 'x@gmail.com','x@geneseeisd.org.evil.com','x@fakegeneseeisd.org','x@students.geneseeisd.org.evil.com','x@y@geneseeisd.org']){
  const {ctx,calls,out}=sandbox(email);ctx.doGet({parameter:{mode:'courses'}});assert.match(out.text,/School Google account required/);assert.throws(()=>ctx.getDashboardData('courses','2026-12-27','1'),/Sign in/);
  assert.throws(()=>ctx.getPrivateLessonContent(),/Sign in/);assert.throws(()=>ctx.setupDashboardTabs(),/Sign in/);assert.deepEqual(calls,[]);
 }
 for(const email of ['staff@geneseeisd.org','student@students.geneseeisd.org',' STUDENT@STUDENTS.GENESEEISD.ORG ']){
  const {ctx,calls,out}=sandbox(email);ctx.doGet({parameter:{date:'2026-12-18'}});assert.match(out.text,/GCI_SCHOOL_CONTEXT/);assert.match(out.text,/2026-12-18/);assert.match(out.text,/privateLessons/);assert.throws(()=>ctx.getDashboardData('courses','2026-12-27','1'),/Feed disabled/);
  assert.throws(()=>ctx.setupDashboardTabs(),/Teacher-only/);assert.throws(()=>ctx.listDashboardClassroomCourses(),/Teacher-only/);assert.throws(()=>ctx.testDashboardFeed(),/Teacher-only/);assert.deepEqual(calls,['template','properties']);
 }
});
test('school identity is checked even for malformed or legacy requests',()=>{const {ctx,calls}=sandbox('student@students.geneseeisd.org');assert.throws(()=>ctx.getDashboardData('full','','1'),/Invalid request/);assert.throws(()=>ctx.getDashboardData('courses','2026-02-30','1'),/Invalid requested date/);assert.deepEqual(calls,[]);});

test('private lesson RPC uses fixed repository and credential only after authorization',()=>{
 const bundle={schemaVersion:1,updatedAt:'2026-12-26',title:'Synthetic lessons',timezone:'America/Detroit',sessions:[{name:'1st Session',start:'07:00',end:'08:45'},{name:'2nd Session',start:'08:50',end:'10:35'},{name:'3rd Session',start:'12:05',end:'13:50'}],phases:['Starter','Focus','Break','Focus','Cleanup'].map((name,i)=>({name,minutes:[15,40,10,30,10][i],icon:'-',message:'Sample'})),brainAlternates:[],days:{'2026-12-18':{instructionalDay:false,learningTargets:{shared:'',third:''},focusPlans:{shared:null,third:null},starter:null,qotd:null,brain:null,exit:null,reminders:[]}}};
 const events=[],cache=new Map(),ctx=vm.createContext({CacheService:{getScriptCache:()=>({get:k=>cache.get(k),getAll:ks=>Object.fromEntries(ks.map(k=>[k,cache.get(k)])),put:(k,v)=>cache.set(k,v),putAll:items=>Object.entries(items).forEach(([k,v])=>cache.set(k,v))})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{getUuid:()=> 'abc-123'},Session:{getActiveUser:()=>({getEmail:()=> 'student@students.geneseeisd.org'})},PropertiesService:{getScriptProperties:()=>({getProperty:key=>{events.push(key);return 'synthetic-read-credential';}})},UrlFetchApp:{fetch:(url,opts)=>{assert.equal(url,'https://api.github.com/repos/aspiece/gci-classroom-content/contents/data/classroom-content.json?ref=main');assert.equal(opts.method,'get');assert.equal(opts.headers.Authorization,'Bearer synthetic-read-credential');assert.equal(opts.followRedirects,false);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(bundle)};}}});
 vm.runInContext(fs.readFileSync('apps-script/classroom-dashboard/Validation.gs','utf8')+'\n'+source,ctx);assert.deepEqual(JSON.parse(ctx.getPrivateLessonContent()),bundle);assert.deepEqual(events,['GCI_LESSON_READ_TOKEN']);assert.ok(!ctx.getPrivateLessonContent().includes('synthetic-read-credential'));assert.deepEqual(events,['GCI_LESSON_READ_TOKEN'],'repeated read must use shared cache');
});
