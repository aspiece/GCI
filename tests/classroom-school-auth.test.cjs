const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('apps-script/classroom-dashboard/Code.gs','utf8');
function sandbox(email){
 const calls=[];const out={text:'',setTitle(){return this;},addMetaTag(){return this;}};
 const ctx=vm.createContext({Session:{getActiveUser:()=>({getEmail:()=>email})},HtmlService:{createHtmlOutput:s=>{out.text=s;return out;}},UrlFetchApp:{fetch:()=>{calls.push('template');return {getResponseCode:()=>200,getContentText:()=>'<html><head></head><body id="classroom-assignments"></body></html>'};}},ScriptApp:{getService:()=>({getUrl:()=> 'https://script.google.com/test'})},PropertiesService:{getScriptProperties:()=>{calls.push('properties');return {getProperty:()=>null};}},console});vm.runInContext(source,ctx);return {ctx,calls,out};
}
test('only exact school domains may render the classroom and access summaries',()=>{
 for(const email of ['', 'x@gmail.com','x@geneseeisd.org.evil.com','x@fakegeneseeisd.org','x@students.geneseeisd.org.evil.com','x@y@geneseeisd.org']){
  const {ctx,calls,out}=sandbox(email);ctx.doGet({parameter:{mode:'courses'}});assert.match(out.text,/School Google account required/);assert.throws(()=>ctx.getDashboardData('courses','2026-12-27','1'),/Sign in/);
  assert.throws(()=>ctx.setupDashboardTabs(),/Sign in/);assert.deepEqual(calls,[]);
 }
 for(const email of ['staff@geneseeisd.org','student@students.geneseeisd.org',' STUDENT@STUDENTS.GENESEEISD.ORG ']){
  const {ctx,calls,out}=sandbox(email);ctx.doGet({parameter:{date:'2026-12-18'}});assert.match(out.text,/GCI_SCHOOL_CONTEXT/);assert.match(out.text,/2026-12-18/);assert.throws(()=>ctx.getDashboardData('courses','2026-12-27','1'),/Feed disabled/);
  assert.throws(()=>ctx.setupDashboardTabs(),/Teacher-only/);assert.throws(()=>ctx.listDashboardClassroomCourses(),/Teacher-only/);assert.throws(()=>ctx.testDashboardFeed(),/Teacher-only/);assert.deepEqual(calls,['template','properties']);
 }
});
test('school identity is checked even for malformed or legacy requests',()=>{const {ctx,calls}=sandbox('student@students.geneseeisd.org');assert.throws(()=>ctx.getDashboardData('full','','1'),/Invalid request/);assert.throws(()=>ctx.getDashboardData('courses','2026-02-30','1'),/Invalid requested date/);assert.deepEqual(calls,[]);});
