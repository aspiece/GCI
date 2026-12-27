/* Teacher planning UI. Only approved public lesson text belongs in an export.
   Drafts remain in this browser; GitHub authentication is required to publish. */
const GCIPlanner=(()=>{
  const C=typeof module!=='undefined'?require('./dashboard-content.js'):GCIContent;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const section=(title,fields)=>({title,fields});
  const f=(path,label,kind='text')=>({path,label,kind,key:path.join('_').toLowerCase()});
  const focus=(group,title)=>section(title,[
    f(['learningTargets',group], 'Learning target','area'),
    ...[['title','Title'],['task','Task','area'],['steps','Steps (one per line)','list'],['criteria','Success criteria (one per line)','list'],['hint','Hint','area'],['helpRoutine','Help routine','area'],['resourceUrl','Resource URL','url'],['resourceLabel','Resource label']].map(([k,l,t])=>f(['focusPlans',group,k],l,t)),
    ...[0,1].flatMap((i)=>[f(['focusPlans',group,'resources',i,'url'],'Resource '+(i+2)+' URL','url'),f(['focusPlans',group,'resources',i,'label'],'Resource '+(i+2)+' label')])]);
  const sections=[
    section('Daily starter / discussion', [['lens','Lens'],['topic','Topic'],['csFocus','CS focus'],['prompt','Student prompt','area'],['context','Context','area'],['techIcon','Tech icon'],['iconRole','Icon role','area'],['iconContribution','Icon contribution','area'],['goDeeper','Go deeper','area']].map(([k,l,t])=>f(['starter',k],l,t))),
    section('Python question of the day', [['mode','Question mode','mode'],['title','Challenge title'],['question','Question','area'],['code','Code','code'],['choices','Choices (one per line)','list'],['answer','Answer'],['explanation','Explanation','area'],['discussion','Discussion','area'],['sourceUrl','Source URL','url']].map(([k,l,t])=>f(['qotd',k],l,t))),
    focus('shared','Focus plan · 1st and 2nd Session'),focus('third','Focus plan · 3rd Session'),
    section('Brain break',[['title','Activity title'],['category','Category'],['instructions','Instructions','area'],['returnCue','Return cue','area'],['duration','Duration (minutes)','number'],['alternative','Accessible alternative','area'],['resourceUrl','Resource URL','url']].map(([k,l,t])=>f(['brain',k],l,t))),
    section('Exit ticket',[['title','Title'],['prompt','Student prompt','area'],['instructions','Instructions','area'],['responseUrl','Response URL','url']].map(([k,l,t])=>f(['exit',k],l,t))),
    section('Daily reminders',[f(['reminders'],'Reminders: title | message, one per line','reminders')])
  ];
  const allFields=sections.flatMap(s=>s.fields);
  const map=new Map(allFields.map(x=>[x.key,x]));
  const blankPlan=()=>({title:'',task:'',steps:[],criteria:[],hint:'',helpRoutine:'',resourceUrl:'',resourceLabel:'',resources:[{url:'',label:''},{url:'',label:''}]});
  const blankDay=()=>({instructionalDay:false,learningTargets:{shared:'',third:''},focusPlans:{shared:blankPlan(),third:blankPlan()},starter:{lens:'',topic:'',csFocus:'',prompt:'',context:'',techIcon:'',iconRole:'',iconContribution:'',goDeeper:''},qotd:{mode:'debug',title:'',question:'',code:'',choices:[],answer:'',explanation:'',discussion:'',sourceUrl:''},brain:{title:'',category:'',instructions:'',returnCue:'',duration:5,alternative:'',resourceUrl:''},exit:{title:'',prompt:'',instructions:'',responseUrl:''},reminders:[]});
  function forEdit(day){
    const b=blankDay();if(!day)return b;
    b.instructionalDay=day.instructionalDay;
    for(const k of ['learningTargets','starter','qotd','brain','exit'])if(day[k])b[k]={...b[k],...clone(day[k])};
    b.reminders=clone(day.reminders||[]);
    for(const group of ['shared','third'])if(day.focusPlans?.[group]){
      const p=clone(day.focusPlans[group]);b.focusPlans[group]={...b.focusPlans[group],...p,resources:[0,1].map(i=>p.resources?.[i]||{url:'',label:''})};
    }
    return b;
  }
  const get=(obj,path)=>path.reduce((v,k)=>v?.[k],obj);
  function set(obj,path,value){let at=obj;path.slice(0,-1).forEach(k=>{at=at[k]});at[path.at(-1)]=value;}
  const hasStrings=(x,ignore=[])=>Object.entries(x).some(([k,v])=>!ignore.includes(k)&&(typeof v==='string'?v.trim():Array.isArray(v)?v.length>0:false));
  function normalize(d){
    const x=forEdit(d);
    for(const g of ['shared','third']){
      const p=x.focusPlans[g];
      p.resources=p.resources.filter(r=>r.url.trim());
      x.focusPlans[g]=hasStrings(p,['resourceLabel'])?p:null;
    }
    if(!hasStrings(x.starter))x.starter=null;
    if(!hasStrings(x.qotd,['mode']))x.qotd=null;
    if(!hasStrings(x.brain))x.brain=null;
    if(!hasStrings(x.exit))x.exit=null;
    x.reminders=x.reminders.filter(r=>r.title||r.message);
    return x;
  }
  const list=text=>String(text).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  function valueFor(kind,text){
    if(kind==='list')return list(text);
    if(kind==='reminders')return list(text).map(x=>{const cut=x.indexOf('|');return cut<0?{title:x,message:''}:{title:x.slice(0,cut).trim(),message:x.slice(cut+1).trim()};});
    if(kind==='number'){const n=Number(text);return Number.isFinite(n)&&n>0?n:5;}
    if(kind==='mode')return text==='codehs'?'codehs':'debug';
    return String(text);
  }
  const display=(field,val)=>field.kind==='list'?(val||[]).join('\n'):field.kind==='reminders'?(val||[]).map(r=>r.title+' | '+r.message).join('\n'):String(val??'');
  function csvDrafts(text,existing,today){
    const rows=C.parseCsv(text),headers=(rows.shift()||[]).map(x=>x.trim().toLowerCase());
    if(headers[0]!=='date'||new Set(headers).size!==headers.length||headers.some(k=>k!=='date'&&k!=='instructional_day'&&!map.has(k)))throw Error('Use the CSV template: unique known headers, beginning with date.');
    if(!rows.length||rows.length>500)throw Error('Import 1–500 lesson rows.');
    const seen=new Set(),out={};
    for(const [i,row] of rows.entries()){
      const date=String(row[0]||'').trim();
      if(!C.iso(date)||seen.has(date)||row.length>headers.length)throw Error('Invalid or duplicate date on CSV row '+(i+2)+'.');
      seen.add(date);const day=forEdit(existing(date));
      headers.slice(1).forEach((key,j)=>{
        const value=String(row[j+1]??'');if(!value.trim())return;
        if(key==='instructional_day'){if(!/^(true|false|yes|no|1|0)$/i.test(value.trim()))throw Error('Use true or false for instructional_day on row '+(i+2));day.instructionalDay=/^(true|yes|1)$/i.test(value.trim());return;}
        const field=map.get(key),next=value==='[clear]'?'':value;
        if(date>today&&['qotd_answer','qotd_explanation'].includes(key)&&next.trim())throw Error('Future question answers must not be placed in public lesson content (row '+(i+2)+').');
        set(day,field.path,valueFor(field.kind,next));
      });
      out[date]=day;
    }
    return out;
  }
  function publish(bundle,drafts,today,linkDraft){
    const out=clone(bundle);out.updatedAt=today;if(linkDraft!==undefined)out.quickLinks=C.validateQuickLinks(linkDraft);
    for(const [date,day] of Object.entries(drafts)){
      if(!C.iso(date))throw Error('Invalid draft date');
      out.days[date]=normalize(day);
    }
    out.days=Object.fromEntries(Object.entries(out.days).sort(([a],[b])=>a.localeCompare(b)));
    return C.validate(out);
  }
  function csvTemplate(){return ['date','instructional_day',...allFields.map(x=>x.key)].join(',')+'\n';}
  const shouldLaunchPublisher=(hostname,offline,hasDraft)=>['geneseelearninglab.com','www.geneseelearninglab.com'].includes(String(hostname).toLowerCase())&&offline!=='1'&&!hasDraft;
  return {sections,forEdit,normalize,get,set,valueFor,display,csvDrafts,publish,csvTemplate,shouldLaunchPublisher};
})();
if(typeof module!=='undefined')module.exports=GCIPlanner;
if(typeof document!=='undefined')(()=>{
  const $=id=>document.getElementById(id),P=GCIPlanner,C=GCIContent;
  const today=(()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return parts.year+'-'+parts.month+'-'+parts.day;})();
  let bundle,drafts={},activeDate=today,editor=null,pending=null,monthDate,linkDraft;
  const storeKey='gci.teacher.lesson-drafts.v1',linkStoreKey='gci.teacher.quick-links.v1';
  const publishContext=window.GCI_PUBLISH_CONTEXT,live=Boolean(publishContext&&typeof google!=='undefined'&&google.script?.run);let publishedSha='',saving=false;
  const secureUrl='https://script.google.com/a/macros/geneseeisd.org/s/AKfycbwXttUCanTkuMDzvmPM20b273ZI_OPzgGVftY7en-do91N2KDEwYnwL7h4Vo8JdK70Q/exec';
  function secureDateUrl(date){return new URL('?date='+encodeURIComponent(date),secureUrl).href;}
  if(!live){
    const params=new URLSearchParams(location.search),requested=params.get('date'),link=$('open-publisher');link.hidden=false;link.href=secureDateUrl(C.iso(requested)?requested:today);
    // Preserve any existing browser-only draft; do not strand it on another origin.
    let localDraft=true;try{localDraft=Object.keys(JSON.parse(localStorage.getItem(storeKey)||'{}')).length>0||localStorage.getItem(linkStoreKey)!==null;}catch{}
    if(P.shouldLaunchPublisher(location.hostname,params.get('offline'),localDraft)){location.replace(link.href);}
    if(['geneseelearninglab.com','www.geneseelearninglab.com'].includes(location.hostname.toLowerCase())){
      const recover=$('recover-local-drafts');if(localDraft&&recover){recover.hidden=false;recover.onclick=()=>{try{const data={days:JSON.parse(localStorage.getItem(storeKey)||'{}'),quickLinks:JSON.parse(localStorage.getItem(linkStoreKey)||'null')};download('classroom-local-drafts.json',JSON.stringify(data,null,2),'application/json');}catch{$('planner-status').textContent='Could not export this browser’s drafts.';}};}
      $('planner-status').textContent='Sign in with your school Google account to load and edit private lessons.';$('lesson-title').textContent='Teacher sign-in required';return;
    }
  }
  const server=(name,arg)=>new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[name](...(arg===undefined?[]:[arg])));
  const dateUrl=date=>live?new URL('?date='+encodeURIComponent(date),publishContext.webAppUrl).href:new URL('?date='+encodeURIComponent(date),location.href).href;
  const status=(message,error=false)=>{$('planner-status').textContent=message;$('planner-status').classList.toggle('error',error);};
  const current=date=>drafts[date]||bundle.days[date];
  function persist(){
    try{localStorage.setItem(storeKey,JSON.stringify(drafts));return true;}catch{status('Draft is in memory only; browser storage is unavailable. Export before closing.',true);return false;}
  }
  const fmt=(date,options)=>new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{...options,timeZone:'UTC'});
  const iso=date=>date.toISOString().slice(0,10);
  function dateList(){
    const first=new Date(monthDate+'T12:00:00Z'),month=first.getUTCMonth(),year=first.getUTCFullYear(),last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    $('month-label').textContent=fmt(monthDate,{month:'long',year:'numeric'});
    const container=$('date-list');container.replaceChildren();
    for(let i=1;i<=last;i++){
      const date=iso(new Date(Date.UTC(year,month,i,12))),b=document.createElement('button');b.type='button';b.className='date-item';b.setAttribute('aria-current',date===activeDate?'date':'false');
      const label=document.createElement('span');label.textContent=fmt(date,{weekday:'short',month:'short',day:'numeric'});
      const detail=document.createElement('small');detail.textContent=(current(date)?.instructionalDay?'●':'○')+(drafts[date]?' ✎':'');detail.setAttribute('aria-label',(current(date)?.instructionalDay?'Class day':'No class or unplanned')+(drafts[date]?', local draft':''));
      b.append(label,detail);b.onclick=()=>selectDate(date);container.append(b);
    }
  }
  function changeMonth(delta){const d=new Date(monthDate+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta,1);monthDate=iso(d);dateList();}
  function save(){
    drafts[activeDate]=editor;const ok=persist();if(ok)status('Draft saved on this device. Not published.');dateList();
  }
  function saveLinks(){
    const state=$('quick-links-state');let storageOk=true;
    try{localStorage.setItem(linkStoreKey,JSON.stringify(linkDraft));}catch{storageOk=false;}
    try{C.validateQuickLinks(linkDraft);state.textContent=storageOk?'Quick Links draft saved on this device. Not published.':'Draft is in memory only; export before closing.';state.classList.toggle('error',!storageOk);}
    catch(error){state.textContent=error.message+' Correct the draft before exporting.';state.classList.add('error');}
  }
  function buildLinks(){
    const rows=$('quick-links-list');rows.replaceChildren();
    linkDraft.forEach((item,i)=>{
      const row=document.createElement('div');row.className='quick-link-row';
      const field=(name,type,value)=>{const label=document.createElement('label'),input=document.createElement('input');label.textContent=name;input.id='quick-link-'+i+'-'+type;label.htmlFor=input.id;input.type=type==='url'?'url':'text';input.value=value;input.maxLength=type==='url'?2048:100;input.addEventListener('input',()=>{item[type==='url'?'url':'label']=input.value;saveLinks();});const wrap=document.createElement('div');wrap.className='field';wrap.append(label,input);return wrap;};
      const controls=document.createElement('div');controls.className='quick-link-controls';
      const control=(title,aria,disabled,run)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=title;b.setAttribute('aria-label',aria+' link '+(i+1));b.disabled=disabled;b.onclick=run;controls.append(b);};
      const move=delta=>{const j=i+delta;[linkDraft[i],linkDraft[j]]=[linkDraft[j],linkDraft[i]];buildLinks();saveLinks();$('quick-link-'+j+'-label').focus();};
      control('↑','Move up',i===0,()=>move(-1));control('↓','Move down',i===linkDraft.length-1,()=>move(1));control('Remove','Remove',false,()=>{linkDraft.splice(i,1);buildLinks();saveLinks();$('add-quick-link').focus();});
      row.append(field('Link '+(i+1)+' name','label',item.label),field('Link '+(i+1)+' URL','url',item.url),controls);rows.append(row);
    });
    $('add-quick-link').disabled=linkDraft.length>=20;
    if(!linkDraft.length){const p=document.createElement('p');p.textContent='No links will appear on the student dashboard.';rows.append(p);}
  }
  function loadLinks(){
    linkDraft=C.quickLinks(bundle);
    let saved=false;
    try{const raw=localStorage.getItem(linkStoreKey);if(raw!==null){const value=JSON.parse(raw);if(Array.isArray(value)&&value.length<=20&&value.every(item=>item&&typeof item.label==='string'&&typeof item.url==='string')){linkDraft=value.map(({label,url})=>({label,url}));saved=true;}}}catch{}
    buildLinks();if(saved)saveLinks();else $('quick-links-state').textContent='Published Quick Links loaded.';
  }
  $('add-quick-link').onclick=()=>{if(linkDraft.length>=20)return;linkDraft.push({label:'',url:''});buildLinks();saveLinks();$('quick-link-'+(linkDraft.length-1)+'-label').focus();};
  $('reset-quick-links').onclick=()=>{if(!confirm('Discard local Quick Links changes and restore the published list?'))return;linkDraft=C.quickLinks(bundle);try{localStorage.removeItem(linkStoreKey);}catch{}buildLinks();$('quick-links-state').classList.remove('error');$('quick-links-state').textContent='Published Quick Links restored.';};
  document.querySelector('.quick-manager-jump').addEventListener('click',event=>{event.preventDefault();$('quick-links-details').open=true;$('quick-links-manager').scrollIntoView({block:'start'});$('quick-links-details').querySelector('summary').focus();});
  function buildForm(){
    const form=$('lesson-form');form.replaceChildren();
    for(const [index,section] of P.sections.entries()){
      const d=document.createElement('details');d.className='planner-panel';d.open=index===0||index===2;const summary=document.createElement('summary');summary.textContent=section.title;d.append(summary);
      const grid=document.createElement('div');grid.className='field-grid';
      for(const field of section.fields){
        const box=document.createElement('div');box.className='field'+(['area','code','list','reminders'].includes(field.kind)?' wide':'');
        const label=document.createElement('label');label.htmlFor='field-'+field.key;label.textContent=field.label;box.append(label);
        const rich=['area','text','list','reminders'].includes(field.kind);
        let el;if(field.kind==='mode'){el=document.createElement('select');for(const mode of ['debug','codehs']){const option=document.createElement('option');option.value=mode;option.textContent=mode==='debug'?'Local Python review':'CodeHS question';el.append(option);}}
        else if(rich||field.kind==='code'){el=document.createElement('textarea');if(field.kind==='code')el.className='code';}
        else {el=document.createElement('input');el.type=field.kind==='number'?'number':field.kind==='url'?'url':'text';if(field.kind==='number'){el.min='1';el.max='180';}}
        el.id=label.htmlFor;el.value=P.display(field,P.get(editor,field.path));
        if(activeDate>today&&['qotd_answer','qotd_explanation'].includes(field.key)){el.disabled=true;el.placeholder='Available on or after the lesson date';}
        el.addEventListener('input',()=>{P.set(editor,field.path,P.valueFor(field.kind,el.value));save();});if(rich&&!el.disabled)GCIRichEditor.mount(box,el,field);else box.append(el);grid.append(box);
      }
      d.append(grid);form.append(d);
    }
  }
  function selectDate(date){
    if(!C.iso(date))return status('Choose a valid date.',true);
    activeDate=date;monthDate=date.slice(0,7)+'-01';editor=P.forEdit(current(date));
    if(live){google.script.history.replace({}, {date}, '');}else{const url=new URL(location.href);url.searchParams.set('date',date);history.replaceState(null,'',url);}
    $('lesson-date').value=date;$('lesson-title').textContent=fmt(date,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
    $('lesson-subtitle').textContent=bundle.days[date]?'Existing lesson date':'Unplanned date · create a new lesson draft';
    $('is-instructional').checked=editor.instructionalDay;
    $('student-link').href='Classroom_Dashboard.html?date='+encodeURIComponent(date);
    if(!live)$('open-publisher').href=secureDateUrl(date);
    dateList();buildForm();
    status(drafts[date]?'Local draft loaded. Not published.':'Published JSON loaded. Edit to save a local draft.');
  }
  function download(name,content,mime){
    const href=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  $('lesson-form').addEventListener('submit',event=>{event.preventDefault();save();});
  $('prev-month').onclick=()=>changeMonth(-1);$('next-month').onclick=()=>changeMonth(1);
  $('lesson-date').onchange=e=>selectDate(e.target.value);
  $('is-instructional').onchange=e=>{editor.instructionalDay=e.target.checked;save();};
  $('reset-day').onclick=()=>{if(!drafts[activeDate])return status('No local draft to discard.');if(confirm('Discard this local draft and restore the published plan?')){delete drafts[activeDate];persist();selectDate(activeDate);}};
  $('copy-link').onclick=async()=>{try{await navigator.clipboard.writeText(dateUrl(activeDate));status('Edit link copied. Local drafts are not included.');}catch{status('Use the address bar to copy the date-specific edit link.',true);}};
  $('csv-template').onclick=()=>download('classroom-lesson-template.csv',P.csvTemplate(),'text/csv');
  $('csv-input').onchange=async e=>{
    pending=null;$('apply-import').hidden=true;$('csv-preview').hidden=true;
    const file=e.target.files?.[0];if(!file)return;
    try{
      if(file.size>1000000)throw Error('CSV file must be under 1 MB.');
      pending=P.csvDrafts(await file.text(),current,today);
      P.publish(bundle,{...drafts,...pending},today);const dates=Object.keys(pending).sort();
      $('csv-preview').textContent=dates.length+' lesson drafts ready to import: '+dates[0]+(dates.length>1?' to '+dates.at(-1):'')+'. Existing blank fields will be preserved.';
      $('csv-preview').hidden=false;$('apply-import').hidden=false;status('Review the import, then apply it to local drafts.');
    }catch(err){status('CSV not imported: '+err.message,true);}
  };
  $('apply-import').onclick=()=>{if(!pending)return;const n=Object.keys(pending).length;Object.assign(drafts,pending);pending=null;persist();$('csv-preview').hidden=true;$('apply-import').hidden=true;$('csv-input').value='';selectDate(activeDate);status(n+' lesson drafts imported. Nothing was published.');};
  $('export-json').onclick=()=>{try{const out=P.publish(bundle,drafts,today,linkDraft);download('classroom-content.json',JSON.stringify(out,null,2)+'\n','application/json');status('Validated JSON downloaded. Publish it through the authenticated GitHub content folder.');}catch(error){status('Export stopped: '+error.message,true);}};
  $('save-live').onclick=async()=>{
    if(!live||saving)return;
    let candidate;try{candidate=P.publish(bundle,drafts,today,linkDraft);}catch(error){status('Save stopped: '+error.message,true);return;}
    saving=true;$('save-live').disabled=true;$('save-live-bottom').disabled=true;$('editor-controls').inert=true;$('lesson-date').disabled=true;document.querySelector('.planner-sidebar').inert=true;status('Saving and publishing to the student dashboard…');
    try{const result=await server('publishLessonContent',{expectedSha:publishedSha,bundle:candidate});bundle=C.validate(result.bundle);publishedSha=result.sha;drafts={};persist();try{localStorage.removeItem(linkStoreKey);}catch{}loadLinks();selectDate(activeDate);status(result.unchanged?'No changes to publish.':'Saved and committed to GitHub. Student dashboard refreshes automatically.');}
    catch(error){status('Save did not complete: '+(error?.message||'Please reload and try again.')+' Local drafts kept.',true);}
    finally{saving=false;$('save-live').disabled=false;$('save-live-bottom').disabled=false;$('editor-controls').inert=false;$('lesson-date').disabled=false;document.querySelector('.planner-sidebar').inert=false;}
  };
  $('save-live-bottom').onclick=()=>$('save-live').click();
  (async()=>{try{if(live){const result=await server('getLessonContent');bundle=C.validate(result.bundle);publishedSha=result.sha;$('save-live').hidden=false;$('save-live-bottom').hidden=false;$('offline-note').hidden=true;$('live-note').hidden=false;$('publish-title').textContent='Save and backup';$('publish-help').textContent='Publish all lesson and Quick Links drafts or download a backup of the content file.';$('export-json').textContent='Download backup JSON';$('github-upload-link').hidden=true;}else{const response=await fetch('data/classroom-content.json',{cache:'no-cache'});if(!response.ok)throw Error('Unable to load lesson file');bundle=C.validate(await response.json());}try{const saved=JSON.parse(localStorage.getItem(storeKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))drafts=saved;}catch{}
    loadLinks();$('editor-controls').hidden=false;const requested=live?publishContext.date:new URLSearchParams(location.search).get('date');selectDate(C.iso(requested)?requested:today);
  }catch(error){status(error.message,true);$('lesson-title').textContent='Lesson content unavailable';}})();
})();
