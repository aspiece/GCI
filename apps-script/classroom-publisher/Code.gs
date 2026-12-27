/* Private school-only publisher. Deploy as owner with access "Only myself".
 * Script property GCI_PRIVATE_PUBLISH_TOKEN contains a repo-scoped fine-grained PAT.
 * All privileged helpers are private (trailing underscore). */
const PUBLISH_OWNER_='aspiece@geneseeisd.org';
const PUBLISH_API_='https://api.github.com/repos/aspiece/gci-classroom-content/contents/data/classroom-content.json';
const SITE_='https://geneseelearninglab.com/';
function requirePublisher_(){
  const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
  if(email!==PUBLISH_OWNER_)throw Error('Only the authorized school account can publish classroom content.');
  return email;
}
function token_(){
  const value=PropertiesService.getScriptProperties().getProperty('GCI_PRIVATE_PUBLISH_TOKEN');
  if(!value)throw Error('The restricted publishing credential has not been configured.');
  return value;
}
function github_(method,body){
  const options={method,headers:{Authorization:'Bearer '+token_(),Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},muteHttpExceptions:true,followRedirects:false};
  if(body!==undefined){options.contentType='application/json';options.payload=JSON.stringify(body);}
  let response;try{response=UrlFetchApp.fetch(PUBLISH_API_+(method==='get'?'?ref=main':''),options);}catch(e){throw Error('Could not contact GitHub. Your draft was not discarded.');}
  const status=response.getResponseCode();
  if(status===409||status===422)throw Error('The published content changed or GitHub rejected the update. Reload and review your draft before trying again.');
  if(status===401||status===403||status===404)throw Error('GitHub publishing is not authorized. Check the restricted credential.');
  if(status<200||status>=300)throw Error('GitHub returned an unexpected response. Your draft was not discarded.');
  try{return JSON.parse(response.getContentText());}catch{throw Error('Invalid response from GitHub.');}
}
function readContent_(){
  const data=github_('get');
  if(data.type!=='file'||data.path!=='data/classroom-content.json'||!data.sha||data.encoding!=='base64')throw Error('Unexpected classroom content file.');
  let content;try{content=JSON.parse(Utilities.newBlob(Utilities.base64Decode(data.content.replace(/\s/g,''))).getDataAsString('UTF-8'));}catch{throw Error('Could not decode the published lesson file.');}
  return {sha:data.sha,bundle:GCIContent.validate(content)};
}
function getLessonContent(){
  requirePublisher_();
  return readContent_();
}
function equalJson_(a,b){
  if(a===b)return true;
  if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>equalJson_(v,b[i]));
  const ka=Object.keys(a).sort(),kb=Object.keys(b).sort();
  return ka.length===kb.length&&ka.every((k,i)=>k===kb[i]&&equalJson_(a[k],b[k]));
}
function publishLessonContent(request){
  requirePublisher_();
  if(!request||typeof request!=='object'||typeof request.expectedSha!=='string'||!/^[a-f0-9]{40}$/.test(request.expectedSha)||!request.bundle)throw Error('Invalid save request.');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))throw Error('Another save is in progress. Try again shortly.');
  try{
    const current=readContent_();
    if(current.sha!==request.expectedSha)throw Error('The published content changed. Reload and review your draft before saving.');
    const candidate=JSON.parse(JSON.stringify(request.bundle));
    candidate.updatedAt=Utilities.formatDate(new Date(),'America/Detroit','yyyy-MM-dd');
    if(JSON.stringify(candidate).length>700000)throw Error('The classroom file is too large.');
    GCIContent.validate(candidate);
    for(const k of ['schemaVersion','title','timezone','sessions','phases','brainAlternates']){
      if(!equalJson_(candidate[k],current.bundle[k]))throw Error('Only lesson days and Quick Links may be updated here.');
    }
    for(const date of Object.keys(current.bundle.days))if(!Object.prototype.hasOwnProperty.call(candidate.days,date))throw Error('Existing lesson dates may not be deleted.');
    candidate.quickLinks=GCIContent.quickLinks(candidate);
    if(Object.prototype.hasOwnProperty.call(current.bundle,'quickLinks')&&equalJson_(candidate.days,current.bundle.days)&&equalJson_(candidate.quickLinks,GCIContent.quickLinks(current.bundle)))return {sha:current.sha,bundle:current.bundle,unchanged:true};
    // Google script.run may reorder object keys in its transport. Preserve the
    // existing file shape and untouched records; only merge actual changed days.
    const merged={...current.bundle,updatedAt:candidate.updatedAt,days:{...current.bundle.days},quickLinks:candidate.quickLinks};
    for(const [day,value] of Object.entries(candidate.days))if(!equalJson_(value,current.bundle.days[day]))merged.days[day]=value;
    merged.days=Object.fromEntries(Object.entries(merged.days).sort(([a],[b])=>a.localeCompare(b)));
    GCIContent.validate(merged);
    const bytes=Utilities.newBlob(JSON.stringify(merged,null,2)+'\n','application/json').getBytes();
    if(bytes.length>950000)throw Error('Classroom content exceeds the safe file size.');
    const result=github_('put',{message:'Update classroom lesson plans and student quick links',content:Utilities.base64Encode(bytes),sha:current.sha,branch:'main'});
    if(!result.content?.sha||!result.commit?.sha)throw Error('GitHub did not confirm the save. Reload to check the current revision.');
    return {sha:result.content.sha,bundle:merged,commit:result.commit.sha,unchanged:false};
  }finally{lock.releaseLock();}
}
function doGet(e){
  try{requirePublisher_();}catch{return HtmlService.createHtmlOutput('<h1>Teacher access only</h1><p>Sign in with the authorized school account.</p>').setTitle('Teacher access only');}
  // Serve the exact same planner UI, restricted to the school account.
  const r=UrlFetchApp.fetch(SITE_+'teacher-dashboard.html',{muteHttpExceptions:true});
  if(r.getResponseCode()!==200)throw Error('Teacher dashboard is temporarily unavailable.');
  const page=r.getContentText();
  if(!page.includes('id="lesson-form"')||!page.includes('id="save-live"'))throw Error('The publishing interface is still deploying. Try again in a minute.');
  const requested=e?.parameter?.date;
  const initial=GCIContent.iso(requested)?requested:Utilities.formatDate(new Date(),'America/Detroit','yyyy-MM-dd');
  const context=JSON.stringify({date:initial,webAppUrl:ScriptApp.getService().getUrl()}).replace(/</g,'\\u003c');
  const html=page.replace('<head>','<head><base href="'+SITE_+'" target="_top"><script>window.GCI_PUBLISH_CONTEXT='+context+';</script>');
  return HtmlService.createHtmlOutput(html).setTitle('Teacher Dashboard | Genesee Learning Lab').addMetaTag('viewport','width=device-width, initial-scale=1');
}
