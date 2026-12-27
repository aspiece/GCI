'use strict';
const GCI = (() => {
  const courses = ['1st Session', '2nd Session', '3rd Session', 'Career Essentials', 'Career Exploration'];
  const phases = [
    {name:'Daily Starter', minutes:5, icon:'✦', message:'Think, share, and build on an idea.'},
    {name:'Focus', minutes:40, icon:'◎', message:'Begin your work. Take your next step.'},
    {name:'Brain Break', minutes:10, icon:'☀', message:'Pause your work and reset your attention.'},
    {name:'Focus', minutes:40, icon:'◎', message:'Return to your work with a fresh perspective.'},
    {name:'Cleanup', minutes:10, icon:'✓', message:'Save your work and reset your space.'}
  ];
  const sessions = courses.slice(0,3).map((name,i)=>({name,start:['07:00','08:50','12:05'][i],end:['08:45','10:35','13:50'][i]}));
  function sessionCourses(session){
    if(session==='1st Session'||session==='2nd Session')return [session,'Career Essentials'];
    if(session==='3rd Session')return [session,'Career Exploration'];
    return [];
  }
  function localParts(now, tz='America/Detroit') {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
    return {date:`${parts.year}-${parts.month}-${parts.day}`,minute:Number(parts.hour)*60+Number(parts.minute)+Number(parts.second)/60};
  }
  function addDays(iso,n){const d=new Date(`${iso}T12:00:00Z`);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
  function visibleCourseNames(active,all=false,preview=false){const relevant=sessionCourses(active);return all||preview||!relevant.length?courses.slice():relevant;}
  function dueWindow(assignments,anchor,tz='America/Detroit'){
    const end=addDays(anchor,14);
    return (assignments||[]).filter(a=>a.dueDate||a.dueAt).map(a=>({...a,displayDate:a.dueDate||localParts(new Date(a.dueAt),tz).date})).filter(a=>a.displayDate>=anchor&&a.displayDate<end).sort((a,b)=>a.displayDate.localeCompare(b.displayDate)||a.title.localeCompare(b.title));
  }
  function validDate(value){return typeof value==='string'&&/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(value)&&value>='1900-01-01'&&value<='2100-12-31'&&!isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
  function weekDates(iso){const day=new Date(`${iso}T12:00:00Z`).getUTCDay();const monday=addDays(iso,-((day+6)%7));return Array.from({length:7},(_,i)=>addDays(monday,i));}
  function minuteOf(s){const [h,m]=String(s).split(':').map(Number);return h*60+m;}
  function scheduled(now,data){
    const local=localParts(now,data.timezone);
    if(local.date!==(data.today||data.date)||!(data.todayInstructionalDay??data.instructionalDay))return null;
    for(const session of data.sessions||sessions){
      const start=minuteOf(session.start),end=minuteOf(session.end);
      if(local.minute<start||local.minute>=end)continue;
      let offset=0;
      for(let i=0;i<(data.phases||phases).length;i++){
        const phase=(data.phases||phases)[i];
        if(local.minute<start+offset+phase.minutes)return {session:session.name,index:i,remaining:Math.max(0,Math.ceil((start+offset+phase.minutes-local.minute)*60)),sessionEnd:now.getTime()+(end-local.minute)*60000,key:`${local.date}:${session.name}:${i}`};
        offset+=phase.minutes;
      }
    }
    return null;
  }
  function safeUrl(value){try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}}
  function validFeed(value){try{const u=new URL(value);return u.origin==='https://script.google.com'&&/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)&&!u.search&&!u.hash?u.href:'';}catch{return '';}}
  function escape(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function submissionBadge(counts){
    if(!counts||!Number.isInteger(counts.submitted)||!Number.isInteger(counts.total)||counts.total<0||counts.submitted<0||counts.submitted>counts.total)return '<span class="submission-count unavailable">Counts unavailable</span>';
    const complete=counts.total>0&&counts.submitted===counts.total;
    return `<span class="submission-count${complete?' complete':''}" aria-label="${counts.submitted} of ${counts.total} assigned students submitted">${counts.submitted} / ${counts.total} submitted</span>`;
  }
  function learningTargetForSession(data,session){
    if(!data)return '';
    let target='';
    if(session==='3rd Session')target=data.learningTargets?.third;
    else if(session==='1st Session'||session==='2nd Session')target=data.learningTargets?.shared??data.learningTarget;
    return typeof target==='string'?target.trim():'';
  }
  function contentSession(data,group='auto',now=new Date()){
    if(group==='third')return '3rd Session';
    if(group==='shared')return '1st Session';
    return data&&scheduled(now,data)?.session||'1st Session';
  }
  function focusPlanForSession(data,session){
    if(!data?.instructionalDay)return null;
    const group=session==='3rd Session'?'third':session==='1st Session'||session==='2nd Session'?'shared':null;
    const plan=group&&data.focusPlans?.[group];
    return plan&&typeof plan.task==='string'&&plan.task.trim()?plan:null;
  }
  function createCountdown(initialSeconds=300){
    let duration,remainingMs,deadline=null,mode='ready';
    function configure(seconds){
      if(!Number.isInteger(seconds)||seconds<1||seconds>10800)throw new RangeError('Choose a timer duration from 1 second to 180 minutes.');
      duration=seconds;reset();
    }
    function reset(){remainingMs=duration*1000;deadline=null;mode='ready';}
    function snapshot(now=Date.now()){
      if(deadline!==null){remainingMs=Math.max(0,deadline-now);if(remainingMs===0){deadline=null;mode='done';}}
      return {duration,remaining:Math.ceil(remainingMs/1000),mode,running:mode==='running',completed:mode==='done'};
    }
    function start(now=Date.now()){
      const state=snapshot(now);if(state.running)return;
      if(state.completed)reset();
      deadline=now+remainingMs;mode='running';
    }
    function pause(now=Date.now()){if(snapshot(now).running){deadline=null;mode='paused';}}
    function add(seconds,now=Date.now()){
      if(!Number.isInteger(seconds)||seconds<1)throw new RangeError('Added time must be a positive number of seconds.');
      const state=snapshot(now);
      if(remainingMs+seconds*1000>10800000)throw new RangeError('Timer cannot exceed 180 minutes.');
      remainingMs+=seconds*1000;
      if(state.running)deadline=now+remainingMs;
      else if(state.completed)mode='paused';
    }
    configure(initialSeconds);
    return {configure,reset,snapshot,start,pause,add};
  }
  function timerPosition(x,y,width,height,viewportWidth,viewportHeight){
    return {x:Math.max(8,Math.min(x,Math.max(8,viewportWidth-width-8))),y:Math.max(8,Math.min(y,Math.max(8,viewportHeight-height-8)))};
  }
  function validate(data){
    if(!data||data.version!==1||!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Array.isArray(data.courses)||!Array.isArray(data.sessions)||!Array.isArray(data.phases)||data.phases.length!==5)throw new Error('The feed is not a dashboard feed.');
    new Intl.DateTimeFormat('en',{timeZone:data.timezone}).format();
    if(data.phases.some(p=>!Number.isFinite(p.minutes)||p.minutes<=0)||data.sessions.some(s=>!/^\d{2}:\d{2}$/.test(s.start)||!/^\d{2}:\d{2}$/.test(s.end)||minuteOf(s.start)>=minuteOf(s.end)))throw new Error('Check the class schedule in the feed.');
    return data;
  }
  function sample(now=new Date(),selectedDate=''){
    const today=localParts(now).date,date=selectedDate||today,week=weekDates(date);
    return {version:1,date,today,todayInstructionalDay:true,timezone:'America/Detroit',title:'CS Daily Starters',generatedAt:now.toISOString(),instructionalDay:true,learningTarget:'I can test boundary cases and explain how a conditional selects a path.',learningTargets:{shared:'I can test boundary cases and explain how a conditional selects a path.',third:'I can explain and test a method’s behavior.'},focusPlans:{shared:{title:'Build and test your decisions',task:'Use conditionals to complete your current Python task.',steps:['Identify the inputs and decision rules.','Write your conditionals and test each branch.','Explain a boundary test and its result.'],criteria:['I can choose if, elif, and else.','I can explain which branch runs.','I can test a boundary value.'],hint:'Write the decision in plain language. Test a value below, at, and above the boundary.',helpRoutine:'I expected ___.\nInstead, ___.\nI tried ___.',resourceUrl:'https://cs50.dev/',resourceLabel:'Open workspace'},third:{title:'Explain and test a method',task:'Complete the method task assigned by your instructor.',steps:['Identify its inputs and expected result.','Build and test one method.','Explain a test to a partner.'],criteria:['I can explain the method’s behavior.','I can test an expected result.'],hint:'Start with one concrete input and expected result.',helpRoutine:'I expected ___.\nInstead, ___.\nI tried ___.'}},sessions,phases,
      starter:{lens:'Design Lab',topic:'Make the next step clear',csFocus:'Conditionals',prompt:'A game needs to explain why a player cannot open a locked door. How could the message help the player decide what to try next?',context:'Think for a moment. Discuss at your table. Be ready to explain one design choice.',goDeeper:'How should the message change when the player has the key but needs more energy?'},
      brain:{title:'Look up & reset',instructions:'Look away from the screen. Stretch gently if comfortable, then share one small win with your table.',alternative:'Stay seated, rest, or choose a comfortable movement.',returnCue:'Choose your next step before returning to your work.',duration:10},
      exit:{title:'Make your thinking visible',prompt:'Describe one conditional you tested today. What input did you try, what happened, and what would you test next?'},
      courses:courses.map((name,i)=>({name,status:'ready',assignments:i<3?[{title:['Conditionals practice','Test a decision','Explain your solution'][i],dueAt:`${week[i+1]}T20:00:00.000Z`,url:'https://classroom.google.com/',submissions:{submitted:[18,21,24][i],total:24}}]:[]}))};
  }
  return {courses,phases,sessions,sessionCourses,visibleCourseNames,dueWindow,localParts,weekDates,addDays,validDate,scheduled,safeUrl,validFeed,escape,submissionBadge,learningTargetForSession,contentSession,focusPlanForSession,createCountdown,timerPosition,validate,sample};
})();
if(typeof module!=='undefined')module.exports=GCI;
if(typeof document!=='undefined'){
  const $=id=>document.getElementById(id),esc=GCI.escape,md=GCIMarkdown.inline,rich=GCIMarkdown.block;
  const schoolContext=window.GCI_SCHOOL_CONTEXT||null;
  const schoolRun=()=>window.google?.script?.run;
  const defaultFeedUrl='https://script.google.com/macros/s/AKfycbw4Rj6Xqlz61dI8N8jg9v8ehWSgkbLsCLF1ZSUZHk1RzSGf_s5ZDutLj4KfqQYLzQ/exec';
  let data=null,tab='starter',preview=false,feedUrl='',inflight=false,lastKey=null,manual=null,lastSession=null,announcementTimer=null,soundContext=null,generation=0,lastAttempt=0,selectedDate='',assignmentSession='all',targetGroup='auto',focusPanel='task',focusContext='';
  const openCourses=new Map();
  const store={get(key){try{return localStorage.getItem(key)||'';}catch{return '';}},set(key,value){try{localStorage.setItem(key,value);}catch{}}};
  let sound=store.get('gci.dashboard.sound')==='true';
  const countdown=GCI.createCountdown();
  let timerNotified=false,timerLocation=null,timerDrag=null;
  function positionCountdown(x,y){
    const dialog=$('countdown-dialog'),rect=dialog.getBoundingClientRect();
    timerLocation=GCI.timerPosition(x,y,rect.width,rect.height,window.innerWidth,window.innerHeight);
    Object.assign(dialog.style,{left:timerLocation.x+'px',top:timerLocation.y+'px',right:'auto',bottom:'auto',margin:'0'});
  }
  function centerCountdown(){
    timerLocation=null;
    ['left','top','right','bottom','margin'].forEach(property=>$('countdown-dialog').style.removeProperty(property));
  }
  function stopTimerDrag(){
    const handle=$('timer-drag-handle'),id=timerDrag?.id;timerDrag=null;handle.classList.remove('dragging');
    if(id!==undefined&&handle.hasPointerCapture(id))handle.releasePointerCapture(id);
  }
  function openCountdown(){if(!$('countdown-dialog').open)$('countdown-dialog').show();if(timerLocation)positionCountdown(timerLocation.x,timerLocation.y);$('timer-open').setAttribute('aria-expanded','true');}
  function renderCountdown(){
    const state=countdown.snapshot(),text=`${Math.floor(state.remaining/60).toString().padStart(2,'0')}:${(state.remaining%60).toString().padStart(2,'0')}`;
    if($('timer-value').textContent!==text)$('timer-value').textContent=text;
    $('timer-value').classList.toggle('finished',state.completed);
    const toggleLabel=state.running?'Pause':state.completed?'Restart':state.mode==='paused'?'Resume':'Start';
    if($('timer-toggle').textContent!==toggleLabel)$('timer-toggle').textContent=toggleLabel;
    $('timer-minutes').disabled=state.running;
    document.querySelectorAll('[data-minutes]').forEach(button=>button.disabled=state.running);
    document.querySelectorAll('[data-add-seconds]').forEach(button=>button.disabled=state.remaining+Number(button.dataset.addSeconds)>10800);
    const label=state.completed?'Time’s up!':state.running?'Counting down':state.mode==='paused'?'Paused':'Ready';
    if($('timer-status').textContent!==label)$('timer-status').textContent=label;
    const headerLabel=state.mode==='ready'?'Timer':state.completed?'Timer · Done':`Timer ${text}`;
    if($('timer-open').textContent!==headerLabel)$('timer-open').textContent=headerLabel;
    if(state.completed&&!timerNotified){timerNotified=true;openCountdown();playChime();}
  }
  function configureCountdown(minutes){
    if(!Number.isInteger(minutes)||minutes<1||minutes>180){$('timer-minutes').reportValidity();return;}
    countdown.configure(minutes*60);timerNotified=false;$('timer-minutes').value=minutes;renderCountdown();
  }
  function status(text,kind=''){$('connection').textContent=text;$('connection').className=`connection ${kind}`;}
  function currentPhase(now=new Date()){
    if(manual&&now.getTime()>=manual.expires){manual=null;lastKey=null;}
    if(manual)return {...manual,remaining:Math.max(0,Math.ceil((manual.ends-now.getTime())/1000))};
    return data?GCI.scheduled(now,data):null;
  }
  let lastAutoPhaseKey='',manualTabPhaseKey='';
  function selectTab(next){tab=next;if(next==='focus')focusPanel='task';document.querySelectorAll('[data-tab]').forEach(b=>{const selected=b.dataset.tab===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;});$('activity-panel').setAttribute('aria-labelledby',`tab-${tab}`);renderContent();}
  function link(url,label){const safe=GCI.safeUrl(url);return safe?`<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${md(label,0,false)} ↗</a>`:'';}
  function viewedSession(){return GCI.contentSession(data,targetGroup);}
  function renderLearningTarget(){
    const session=viewedSession();
    const target=GCI.learningTargetForSession(data,session);
    const course=session==='3rd Session'?'AP':'Intro';
    $('learning-target').hidden=!data;
    $('target-text').innerHTML=rich(target||`No ${course} learning target is available for this date.`);
    $('target-course').textContent=course;
  }
  function renderFocus(){
    const session=viewedSession(),plan=GCI.focusPlanForSession(data,session),context=data.date+'|'+(session==='3rd Session'?'third':session?'shared':'none');
    if(context!==focusContext){focusContext=context;focusPanel='task';}
    if(!plan){$('activity-panel').innerHTML=`<div class="empty"><div class="eyebrow">FOCUS</div><h1>Focus plan</h1><p>${session?'No Focus plan is scheduled for this date and session.':'Choose a session group in Instructor to preview its Focus plan.'}</p></div>`;return;}
    const steps=Array.isArray(plan.steps)?plan.steps.slice(0,3):[],criteria=Array.isArray(plan.criteria)?plan.criteria.slice(0,3):[];
    if(focusPanel==='criteria'&&!criteria.length)focusPanel='task';
    if(focusPanel==='hint')focusPanel='support';
    const controls=[['task',focusPanel==='task'?"Today's checklist":'Back to checklist'],...(criteria.length?[['criteria','Success criteria']]:[]),['support','Stuck? Start here']];
    const resources=[{url:plan.resourceUrl,label:plan.resourceLabel||'Open work'},...(Array.isArray(plan.resources)?plan.resources:[])].filter((item,index,all)=>GCI.safeUrl(item.url)&&all.findIndex(other=>other.url===item.url)===index).slice(0,3);
    const resourceHtml=resources.length?`<nav class="focus-resource" aria-label="Today's resources"><strong>RESOURCES</strong>${resources.map(item=>link(item.url,item.label||'Open resource')).join('')}</nav>`:'';
    let content='';
    if(focusPanel==='criteria')content=`<h1>Success criteria</h1><ul class="focus-criteria">${criteria.map(item=>`<li>${md(item)}</li>`).join('')}</ul>`;
    else if(focusPanel==='support')content=`<h1>Stuck? Start here</h1><ol class="focus-criteria"><li>Reread the instructions and error message.</li><li>Trace your code or test one input.</li><li>Explain what you tried to a partner.</li><li>Ask your instructor with your expected and actual results.</li></ol>${plan.hint?`<div class="focus-hint lesson-markdown"><strong>Lesson hint:</strong>${rich(plan.hint)}</div>`:''}${plan.helpRoutine?`<div class="focus-hint lesson-markdown">${rich(plan.helpRoutine)}</div>`:''}`;
    else content=`<h1>${md(plan.title||'Focus')}</h1>${plan.task?`<div class="focus-task lesson-markdown">${rich(plan.task)}</div>`:''}${steps.length?`<h2 class="focus-subheading">Today's checklist</h2><ul class="focus-steps focus-checklist">${steps.map(item=>`<li>${md(item)}</li>`).join('')}</ul>`:''}${resourceHtml}`;
    $('activity-panel').innerHTML=`<div class="focus-topline"><div class="eyebrow">FOCUS</div><div class="focus-controls" role="group" aria-label="Focus supports">${controls.map(([key,label])=>`<button data-focus-panel="${key}" aria-pressed="${focusPanel===key}">${esc(label)}</button>`).join('')}</div></div><div class="focus-view">${content}</div>`;
  }
  let qotdStage=0,qotdDate='';
  function renderQotd(q){
    const revealed=qotdStage===1,mode=q.mode==='codehs'?'codehs':'debug';
    const correctIndex=/^[A-D]$/i.test(String(q.answer||'').trim())?String(q.answer).trim().toUpperCase().charCodeAt(0)-65:-1;
    const sourceUrl=GCI.safeUrl(q.sourceUrl);
    const title=mode==='codehs'?'CODEHS · QUESTION OF THE DAY':'PYTHON · DEBUGGING CHALLENGE';
    const choices=Array.isArray(q.choices)?q.choices:[];
    $('activity-panel').innerHTML=`<div class="qotd"><div class="eyebrow">${title}</div><h1>${md(q.title||'Daily Python Challenge')}</h1><div class="qotd-question lesson-markdown">${rich(q.question)}</div>${q.code?`<pre class="qotd-code"><code>${esc(q.code)}</code></pre>`:''}${choices.length?`<div class="qotd-choices">${choices.map((choice,i)=>`<div class="${revealed&&i===correctIndex?'qotd-choice-correct':''}">${String.fromCharCode(65+i)}. ${md(choice)}${revealed&&i===correctIndex?' ✓':''}</div>`).join('')}</div>`:''}<div class="qotd-stages"><button type="button" data-qotd-stage="0" aria-pressed="${!revealed}">Predict</button><button type="button" data-qotd-stage="1" aria-pressed="${revealed}">Reveal</button></div><p class="qotd-prompt">${revealed?'Compare your prediction, explain the bug or behavior, and discuss the correction.':'Predict the behavior on your whiteboard. Discuss possible errors and fixes with your table.'}</p>${revealed?`<div class="qotd-answer"><strong>${q.answer?'Answer: '+md(q.answer):'Solution'}</strong><div class="lesson-markdown">${rich(q.explanation||'Explain the result and how you would verify it.')}</div></div>`:''}${sourceUrl&&mode==='codehs'?`<div class="qotd-actions">${link(sourceUrl,'Open CodeHS QOTD')}</div>`:''}</div>`;
    $('activity-panel').querySelectorAll('[data-qotd-stage]').forEach(button=>button.onclick=()=>{qotdStage=Number(button.dataset.qotdStage);renderQotd(q);});
  }
  let lessonEntries=[];
  function renderLessonBrowser(){
    const browser=$('lesson-browser'),select=$('published-lesson-date');
    lessonEntries=staticBundle?GCIContent.publishedLessons(staticBundle,lastLiveCalendarRows||calendarRows):[];
    browser.hidden=!lessonEntries.length;select.replaceChildren();
    if(!lessonEntries.length)return;
    const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Choose a lesson date';select.append(placeholder);
    let month='',group;
    for(const entry of lessonEntries){
      const key=entry.date.slice(0,7);
      if(key!==month){month=key;group=document.createElement('optgroup');group.label=shortDate(entry.date,{month:'long',year:'numeric'});select.append(group);}
      const opt=document.createElement('option');opt.value=entry.date;opt.textContent=shortDate(entry.date,{weekday:'short',month:'short',day:'numeric'})+' · '+String(entry.title).slice(0,100);group.append(opt);
    }
    select.value=lessonEntries.some(x=>x.date===data?.date)?data.date:'';
  }
  function renderContent(){
    $('deeper').hidden=true;
    renderLearningTarget();
    if(!data){$('activity-panel').innerHTML='<div class="empty"><div class="eyebrow">WELCOME</div><h1>Your classroom, at a glance.</h1><p>Class content is loading. If this takes a while, try refreshing.</p></div>';return;}
    if(qotdDate!==data.date){qotdStage=0;qotdDate=data.date;}
    if(tab==='brain'&&brainContext!==data.date){brainContext=data.date;brainOverride=null;brainTimer=null;brainLastAlternate=-1;}
    const s=tab==='brain'?currentBrain():data[tab];
    if(!data.instructionalDay){
      const neighbors=typeof GCIContent==='undefined'?{previous:null,next:null}:GCIContent.lessonNeighbors(lessonEntries,data.date);
      const previous=neighbors.previous,next=neighbors.next;
      const shortcut=(entry,id,label)=>entry?`<button type="button" class="lesson-jump" id="${id}"><span>${label} · ${esc(shortDate(entry.date,{weekday:'short',month:'short',day:'numeric'}))}</span><small>${esc(entry.title)}</small></button>`:'';
      $('activity-panel').innerHTML=`<div class="empty"><div class="eyebrow">CLASS CALENDAR</div><h1>No class scheduled for ${esc(shortDate(data.date,{weekday:'long',month:'long',day:'numeric'}))}</h1><p>No lesson is scheduled for this date. Your published lessons are still available to review.</p><div class="lesson-jump-list">${shortcut(previous,'preview-previous-day','Previous lesson')}${shortcut(next,'preview-next-day','Next lesson')}</div><p class="context">${lessonEntries.length?'Choose a published lesson above or use the date picker. Reviewing a lesson does not change the class schedule.':'Use the date picker to review another class date.'}</p></div>`;
      if(previous)$('preview-previous-day').onclick=()=>chooseDate(previous.date);
      if(next)$('preview-next-day').onclick=()=>chooseDate(next.date);
      return;
    }
    if(tab==='focus'){renderFocus();return;}
    if(tab==='starter'&&data.qotd){
      renderQotd(data.qotd);
      return;
    }
    if(tab==='starter'&&data.instructionalDay&&!data.qotd&&(!data.staticContent||!s)){
      const legacy=!data.feedRevision;
      $('activity-panel').innerHTML=`<div class="empty"><div class="eyebrow">DAILY STARTER · PYTHON REVIEW</div><h1>Review question unavailable</h1><p>${legacy?'The connected Apps Script feed is an older version or a different deployment.':'No active QOTD question was returned for '+esc(data.date)+'.'}</p><p class="context">Refresh this page or check with your teacher. The previous discussion starter is temporarily unavailable to avoid showing the wrong lesson.</p></div>`;
      return;
    }
    if(!s){$('activity-panel').innerHTML=`<div class="empty"><h1>${tab==='brain'?'Brain Break':tab==='exit'?'Exit Ticket':'Daily Starter'}</h1><p>No ${tab==='brain'?'brain break':tab==='exit'?'exit ticket':'starter'} is scheduled for this date.</p></div>`;return;}
    if(tab==='starter'){
      $('activity-panel').innerHTML=`<span class="chip">${md(s.csFocus||'Computer Science')}</span><div class="eyebrow">${md(s.lens||'DAILY STARTER')}</div><h1>${md(s.techIcon||s.topic||'Let’s think together')}</h1>${s.iconRole?`<div class="context lesson-markdown">${rich(s.iconRole)}</div>`:''}${s.iconContribution?`<div class="context lesson-markdown">${rich(s.iconContribution)}</div>`:''}<div class="prompt lesson-markdown">${rich(s.prompt)}</div><div class="context lesson-markdown">${rich(s.context||'')}</div><div class="routine"><span>01 THINK</span><span>02 SHARE</span><span>03 BUILD</span></div><div id="deeper-content" class="deeper-content lesson-markdown" hidden>${rich(s.goDeeper||'')}</div>`;
      $('deeper').hidden=!s.goDeeper;$('deeper').textContent='Go deeper';
    }else if(tab==='brain'){
      const category=String(s.category||'Creative'),theme=/movement/i.test(category)?'movement':/social|teamwork/i.test(category)?'social':/unplugged|CS/i.test(category)?'cs':'creative';
      const instructions=String(s.instructions||'').split(/(?<=[.!?])\s+/).filter(Boolean);
      $('activity-panel').innerHTML=`<div class="arcade-mission arcade-${theme}"><div class="arcade-top"><span class="arcade-category">${md(category)}</span><span>⚡ BRAIN BREAK LIVE</span></div><div class="arcade-icon" aria-hidden="true">${({movement:'↗',social:'✦',cs:'⌘',creative:'★'})[theme]}</div><h1>${md(s.title||'Brain Break')}</h1><div class="arcade-label">YOUR MISSION</div>${/\n|^\s*(?:[-+*]\s|\d+\.\s|#|>)/.test(s.instructions||'')?`<div class="arcade-steps lesson-markdown">${rich(s.instructions)}</div>`:`<ol class="arcade-steps">${instructions.map(step=>`<li>${md(step)}</li>`).join('')}</ol>`}<div class="arcade-timing"><span>CHALLENGE TIME</span><strong id="arcade-clock">--:--</strong></div><div class="arcade-track"><div id="arcade-progress"></div></div><div class="arcade-return lesson-markdown" id="arcade-return" hidden>${rich(s.returnCue||'Return to your workstation ready to learn.')}</div>${s.alternative?`<details class="arcade-alternative"><summary>Alternative way to participate</summary><div class="lesson-markdown">${rich(s.alternative)}</div></details>`:''}<div class="arcade-controls"><button type="button" id="arcade-shuffle">Shuffle activity</button><button type="button" id="arcade-start">Start timer</button><button type="button" id="arcade-plus">+1 minute</button><button type="button" id="arcade-reset">Today's activity</button></div>${link(s.resourceUrl,'Open activity')}</div>`;
      $('arcade-shuffle').onclick=()=>{const pool=Array.isArray(data?.brainPool)&&data.brainPool.length?data.brainPool:brainAlternates;const next=pool.length===1?0:(brainLastAlternate+1+Math.floor(Math.random()*(pool.length-1)))%pool.length;brainLastAlternate=next;brainOverride=pool[next];brainTimer=null;renderContent();};
      $('arcade-start').onclick=()=>{const duration=Math.max(1,Number(s.duration)||5)*60;brainTimer={duration,ends:Date.now()+duration*1000};updateArcade();};
      $('arcade-plus').onclick=()=>{if(!brainTimer){const duration=Math.max(1,Number(s.duration)||5)*60;brainTimer={duration,ends:Date.now()+duration*1000};}brainTimer.duration+=60;brainTimer.ends+=60000;updateArcade();};
      $('arcade-reset').onclick=()=>{brainOverride=null;brainTimer=null;renderContent();};
      updateArcade();
    }else{
      $('activity-panel').innerHTML=`<div class="eyebrow">REFLECT & CONNECT</div><h1>${md(s.title||'Exit Ticket')}</h1><div class="prompt lesson-markdown">${rich(s.prompt)}</div>${s.instructions?`<div class="context lesson-markdown">${rich(s.instructions)}</div>`:''}${link(s.responseUrl,'Open response form')}`;
    }
  }
  function shortDate(date,options={month:'short',day:'numeric'}){return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US',{...options,timeZone:'UTC'});}
  function renderCourses(){
    const phase=data?GCI.scheduled(new Date(),data):null;
    const active=phase?.session;
    const activeCourses=GCI.sessionCourses(active);
    const today=GCI.localParts(new Date(),data?.timezone||'America/Detroit').date;
    const anchor=data?.date||today,previewDate=anchor!==today;
    const visibleCourses=GCI.visibleCourseNames(assignmentSession,assignmentSession==='all');
    document.querySelector('.deadlines').hidden=false;
    updateRightColumn();
    $('assignment-session').value=assignmentSession;
    lastSession=active;
    $('week-label').textContent=previewDate?'14 days from '+shortDate(anchor):'Next 14 days';
    $('due-title').textContent='Classroom Assignments';
    $('course-scope').textContent=assignmentSession==='all'?'All courses':visibleCourses.join(' + ');
    if(!data){$('courses').innerHTML=visibleCourses.map(name=>`<details class="course" open><summary>${esc(name)}</summary><div class="course-body"><p class="none-due">Connecting to Google Classroom…</p></div></details>`).join('');return;}
    $('courses').innerHTML=visibleCourses.map((name,index)=>{
      const course=data.courses.find(c=>c.name===name)||{name,status:'unconfigured',assignments:[]};
      // The feed uses the selected lesson date; filter against the same date,
      // not the actual current day when reviewing earlier or later lessons.
      const upcoming=GCI.dueWindow(course.assignments,anchor,data.timezone);
      const renderItems=items=>items.map(a=>`<div class="assignment"><div class="assignment-heading"><span class="assignment-title">${GCI.safeUrl(a.url)?link(a.url,a.title):esc(a.title)}</span></div></div>`).join('');
      const renderGroups=items=>[...new Set(items.map(a=>a.displayDate))].map(date=>`<section class="day-group"><div class="day-heading">${shortDate(date,{weekday:'short',month:'short',day:'numeric'})}</div>${renderItems(items.filter(a=>a.displayDate===date))}</section>`).join('');
      let body='';
      if(course.status!=='ready')body=`<p class="none-due">${course.status==='error'?'Assignments unavailable. Try Refresh.':course.status==='loading'?'Loading Classroom assignments…':'Classroom connection not configured.'}</p>`;
      else body=upcoming.length?renderGroups(upcoming):'<p class="none-due">No published whole-class assignments due in this 14-day window.</p>';
      const open=openCourses.has(name)?openCourses.get(name):assignmentSession!=='all'||upcoming.length>0||index===0;
      return `<details class="course ${activeCourses.includes(name)?'active':''}" data-course="${esc(name)}" ${open?'open':''}><summary>${esc(name)}<span class="course-count">${course.status==='ready'?upcoming.length:'—'}</span></summary><div class="course-body">${body}</div></details>`;
    }).join('');
    document.querySelectorAll('[data-course]').forEach(el=>el.addEventListener('toggle',()=>openCourses.set(el.dataset.course,el.open)));
  }
  function updateRightColumn(){
    const hidden=document.querySelector('.deadlines').hidden&&$('reminders').hidden&&$('school-notices').hidden&&$('quick-links').hidden;
    document.querySelector('.right-column').hidden=hidden;
    document.querySelector('.layout').classList.toggle('no-session',hidden);
  }
  function renderQuickLinks(){
    const panel=$('quick-links'),nav=$('quick-links-nav');let links;
    try{links=GCIContent.quickLinks(data||{});}catch{links=GCIContent.quickLinks({});}
    nav.replaceChildren();
    for(const item of links){const a=document.createElement('a');a.href=item.url;a.textContent=item.label+' ↗';a.target='_blank';a.rel='noopener noreferrer';nav.append(a);}
    panel.hidden=!links.length;updateRightColumn();
  }
  function renderReminders(){
    const el=$('reminders'),items=Array.isArray(data?.reminders)?data.reminders:[];
    el.hidden=!items.length;
    el.innerHTML=items.length?`<h3 id="reminders-title">Announcements</h3><ul>${items.map(item=>`<li><strong>${md(item.title)}</strong>${item.message?`<div class="lesson-markdown">${rich(item.message)}</div>`:''}</li>`).join('')}</ul>`:'';
    updateRightColumn();
  }
  function renderSchoolNotices(){
    const el=$('school-notices'),calendar=data?.schoolCalendar;
    if(!calendar){el.hidden=true;updateRightColumn();return;}
    const fullLink='<a href="No_School_Viewer.html" target="_blank" rel="noopener noreferrer">Full calendar ↗</a>';
    if(!['ready','snapshot'].includes(calendar.status)){el.hidden=false;el.innerHTML='<h3 class="notice-heading">School calendar unavailable</h3>'+fullLink;updateRightColumn();return;}
    const events=calendar.events||[];
    if(!events.length){el.hidden=true;el.dataset.date='';updateRightColumn();return;}
    const isNoSchool=item=>/\bno[\s-]+(?:school|students|regular school)\b|\bschools?\s+(?:are\s+)?closed\b/i.test(String(item.event));
    const noSchool=events.filter(isNoSchool),others=events.filter(item=>!isNoSchool(item));
    const othersOpen=el.dataset.date===data.date&&el.querySelector('details')?.open;
    const list=items=>`<ul>${items.map(item=>`<li><strong>${esc(item.school)}</strong><span class="school-event">${esc(item.event)}</span></li>`).join('')}</ul>`;
    el.hidden=false;
    el.dataset.date=data.date;
    el.innerHTML=`<h3 class="notice-heading">${noSchool.length?'No school':'School notices'} · ${shortDate(data.date)}</h3>${noSchool.length?list(noSchool):''}${others.length?`<details${othersOpen?' open':''}><summary>Other notices (${others.length})</summary>${list(others)}</details>`:''}${fullLink}`;
    updateRightColumn();
  }
  function announce(phase){
    if(!phase||!data)return;
    const p=data.phases[phase.index];
    $('announcement-title').textContent=p.name;$('announcement-message').textContent=p.message||'';$('announcement-icon').textContent=p.icon||'✦';$('announcement-session').textContent=phase.session;
    $('timer-phase-notice').textContent=`${phase.session} · ${p.name}: ${p.message||''}`;
    $('timer-phase-notice').hidden=!$('countdown-dialog').open;
    if(timerLocation&&$('countdown-dialog').open)positionCountdown(timerLocation.x,timerLocation.y);
    $('announcement').hidden=false;clearTimeout(announcementTimer);announcementTimer=setTimeout(()=>{$('announcement').hidden=true;$('timer-phase-notice').hidden=true;},6000);
    playChime();
  }
  function playChime(){
    if(sound&&soundContext){try{const oscillator=soundContext.createOscillator(),gain=soundContext.createGain();oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.frequency.value=660;gain.gain.setValueAtTime(.0001,soundContext.currentTime);gain.gain.exponentialRampToValueAtTime(.10,soundContext.currentTime+.03);gain.gain.exponentialRampToValueAtTime(.0001,soundContext.currentTime+.65);oscillator.start();oscillator.stop(soundContext.currentTime+.7);}catch{}}
  }
  const brainAlternates=[
    {title:'Binary Mirror',category:'Movement',instructions:'With a partner, create one gesture for 0 and one for 1. Take turns showing a four-bit pattern. Mirror the sequence, then switch.',returnCue:'Reset your posture and name your next task.',duration:3,alternative:'Use finger signals while seated.'},
    {title:'Human Debugger',category:'CS Unplugged',instructions:'Partner A describes three steps to draw a simple shape. Partner B follows exactly. Find and correct one ambiguous instruction.',returnCue:'Bring one clearer instruction back to your code.',duration:4,alternative:'Describe or draw the steps from your seat.'},
    {title:'Compliment Packet',category:'Social',instructions:'Share one specific appreciation with a partner. Pass a new encouraging message to another classmate.',returnCue:'Thank your partner and return to your work.',duration:3,alternative:'Write or silently signal your appreciation.'},
    {title:'Screen-Free Reset',category:'Movement',instructions:'Look away from the screen. Gently stretch hands and shoulders if comfortable. Notice three objects around you.',returnCue:'Choose one small next step.',duration:3,alternative:'Rest quietly or observe from your seat.'}
  ];
  let brainOverride=null,brainTimer=null,brainLastAlternate=-1,brainContext='';
  function currentBrain(){return brainOverride||data?.brain;}
  function updateArcade(){
    if(tab!=='brain'||!currentBrain())return;
    const phase=currentPhase(),isBreak=phase?.index===2,seconds=Math.max(0,Math.round(phase?.remaining||0));
    const duration=brainTimer?.duration||Math.max(1,Number(currentBrain().duration)||5)*60;
    const elapsed=isBreak?Math.max(0,(data.phases?.[2]?.minutes||10)*60-seconds):0;
    const left=brainTimer?Math.max(0,Math.ceil((brainTimer.ends-Date.now())/1000)):(isBreak?Math.max(0,duration-elapsed):duration);
    const clock=$('arcade-clock'),progress=$('arcade-progress'),cue=$('arcade-return');
    if(clock)clock.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
    if(progress)progress.style.width=(100*left/duration)+'%';
    if(cue){
      const wrapping=left<=30;
      cue.hidden=!wrapping;
      const cueHtml=rich(left===0?(currentBrain().returnCue||'Return to your workstation ready to learn.'):'Wrapping up · '+(currentBrain().returnCue||'Choose your next step before returning to work.'));
      if(cue.innerHTML!==cueHtml)cue.innerHTML=cueHtml;
    }
    const btn=$('arcade-start');if(btn)btn.textContent=brainTimer?'Restart timer':'Start timer';
  }
  function tick(){
    const now=new Date(),tz=data?.timezone||'America/Detroit',local=GCI.localParts(now,tz);
    $('clock').textContent=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:tz});
    const displayedDate=data?.date||local.date;
    const teacherLink=$('teacher-dashboard-link');if(teacherLink)teacherLink.href='teacher-dashboard.html?date='+encodeURIComponent(displayedDate);
    $('date-label').textContent=shortDate(displayedDate,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    if(document.activeElement!==$('date-picker'))$('date-picker').value=displayedDate;
    $('date-label').title=displayedDate===local.date?'Today':`Viewing ${displayedDate}; class timing still follows today`;
    const phase=currentPhase(now),key=phase?.key||'outside';
    if(key!==lastAutoPhaseKey){
      lastAutoPhaseKey=key;
      if(phase&&data?.date===local.date&&manualTabPhaseKey!==key){
        const desired=['starter','focus','brain','focus','exit'][phase.index];
        if(desired&&tab!==desired)selectTab(desired);
      }
    }
    updateArcade();
    if(lastKey!==null&&lastKey!==key&&phase)announce(phase);
    const sessionChanged=lastSession!==(data?GCI.scheduled(now,data)?.session:undefined);
    if(lastKey!==key||sessionChanged){lastKey=key;renderCourses();renderLearningTarget();if(tab==='focus'&&sessionChanged)renderContent();}
    $('session-label').textContent=phase?.session||(data&&!(data.todayInstructionalDay??data.instructionalDay)?'No class today':'Outside class');
    $('phases').innerHTML=(data?.phases||GCI.phases).map((p,i)=>`<li class="${phase?.index===i?'current':phase&&phase.index>i?'past':''}" ${phase?.index===i?'aria-current="step"':''}><span class="phase-number">${i+1}</span>${esc(p.name)}</li>`).join('');
    $('phase-remaining').textContent=phase?`${Math.floor(phase.remaining/60).toString().padStart(2,'0')}:${(phase.remaining%60).toString().padStart(2,'0')}`:'—';
    $('phase-mode').textContent=manual?'Manual · Resume to rejoin schedule':'Scheduled transitions';
    const cue=$('presentation-phase-cue');
    if(cue){
      if(phase&&data?.phases){
        const next=data.phases[phase.index+1];
        const remain=Math.max(0,Math.ceil(phase.remaining));
        const clock=String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');
        cue.textContent=data.date!==local.date?'Preview date · '+clock:next?'Next: '+next.name+' · '+clock:'Session ends · '+clock;
      }else cue.textContent='Presentation mode';
    }
    if(data&&(data.today||data.date)!==local.date&&!inflight&&Date.now()-lastAttempt>60000)refresh();
  }
  function apply(next){
    data=GCI.validate(next);$('app-title').textContent=data.title||'Classroom Dashboard';$('content-date').textContent=shortDate(data.date);
    renderLessonBrowser();renderContent();renderCourses();renderQuickLinks();renderReminders();renderSchoolNotices();tick();
  }
  // Show a recent validated snapshot immediately while the live feed refreshes.
  const snapshotKey='gci.dashboard.snapshot.v1';
  function restoreSnapshot(){
    if(schoolContext)return;
    try{
      const saved=JSON.parse(store.get(snapshotKey));
      const today=GCI.localParts(new Date(),'America/Detroit').date;
      if(!saved||saved.feed!==feedUrl||saved.date!==today||Date.now()-saved.savedAt>15*60*1000)return false;
      // Cached content is a preview, not an authoritative answer source.
      if(saved.payload?.qotd){saved.payload.qotd.answer='';saved.payload.qotd.explanation='';}
      apply(saved.payload);
      status('Showing recent classroom content · Checking for updates…');
      return true;
    }catch{return false;}
  }
  function saveSnapshot(payload){
    if(schoolContext)return;
    try{
      const today=GCI.localParts(new Date(),'America/Detroit').date;
      if(payload.date!==today||JSON.stringify(payload).length>200000)return;
      // Never persist the answer key or explanations in browser storage.
      const snapshot={...payload};
      if(snapshot.qotd)snapshot.qotd={...snapshot.qotd,answer:'',explanation:''};
      store.set(snapshotKey,JSON.stringify({feed:feedUrl,date:today,savedAt:Date.now(),payload:snapshot}));
    }catch{}
  }
  let courseGeneration=0,staticBundle=null,calendarRows=null,lastLiveCalendarRows=null,staticState=null;
  const privateLessons=Boolean(schoolContext?.privateLessons);
  const useSheet=!privateLessons&&new URLSearchParams(location.search).get('source')==='sheet';
  const contentUrl='data/classroom-content.json';
  const calendarSnapshot='data/school-calendar.csv';
  const calendarLive='https://docs.google.com/spreadsheets/d/e/2PACX-1vTy-L_LG8bcMsu2w8HkdMXATdm2EASK-VR_O2XglJCmvzBxSSQ-B3-R_7jfba9DLctPy2Ul6bbLZvvI/pub?gid=371846928&single=true&output=csv';
  function reportStatic(){
    if(!staticState)return;
    const {content,courses,calendar}=staticState;
    const error=courses==='unavailable'||calendar==='unavailable'||content==='saved';
    status('Lesson content '+(content==='saved'?'saved copy':privateLessons?'ready (private)':'ready (JSON)')+' · Classroom '+courses+' · Calendar '+calendar,error?'error':'');
  }
  async function fetchText(url,ms=5000){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
    try{const response=await fetch(url,{cache:'no-cache',signal:controller.signal,credentials:'omit'});
      if(!response.ok)throw Error('Request failed');
      return await response.text();
    }finally{clearTimeout(timer);}
  }
  function readLessonText(){
    if(!privateLessons)return fetchText(contentUrl);
    return new Promise((resolve,reject)=>{
      const run=schoolRun();
      if(!run){reject(Error('School lesson connection unavailable'));return;}
      const timeout=setTimeout(()=>reject(Error('Lesson connection timed out')),20000);
      run.withSuccessHandler(value=>{clearTimeout(timeout);resolve(value);}).withFailureHandler(()=>{clearTimeout(timeout);reject(Error('Private lessons unavailable'));}).getPrivateLessonContent();
    });
  }
  function courseStatus(message,token,failure=false){
    if(token!==courseGeneration)return;
    if(staticState&&data?.staticContent){
      if(failure&&data){data.courses=GCI.courses.map(name=>({name,status:'error',assignments:[]}));renderCourses();}
      staticState.courses=message;reportStatic();
    }else status(message==='updated'?'Connected · Activity and deadlines updated':message==='partial'?'Activity ready · Some Classroom deadlines are unavailable.':'Activity ready · Classroom deadlines unavailable.',message==='updated'?'':'error');
  }
  function refreshCoursework(date){
    const token=++courseGeneration,script=document.createElement('script');
    let finished=false;
    const finish=()=>{if(finished)return false;finished=true;clearTimeout(timeout);script.remove();return true;};
    const timeout=setTimeout(()=>{if(finish())courseStatus('unavailable',token,true);},20000);
    window.gciDashboardCoursesFeed=payload=>{
      if(finished||token!==courseGeneration||payload.requestId!==String(token))return;
      finish();
      if(!data||payload.error||payload.date!==data.date||!Array.isArray(payload.courses)){
        courseStatus('unavailable',token,true);return;
      }
      data.courses=payload.courses;
      renderCourses();if(!data.staticContent)saveSnapshot(data);
      const available=payload.courses.filter(c=>c.status==='ready').length;
      courseStatus(available===payload.courses.length&&available>0?'updated':available>0?'partial':'unavailable',token);
    };
    script.onerror=()=>{if(finish())courseStatus('unavailable',token,true);};
    if(schoolContext){
      const run=schoolRun();if(!run){script.onerror();return;}
      run.withSuccessHandler(window.gciDashboardCoursesFeed).withFailureHandler(script.onerror).getDashboardData('courses',date,String(token));return;
    }
    script.src=`${feedUrl}?callback=gciDashboardCoursesFeed&mode=courses&requestId=${token}&date=${encodeURIComponent(date)}&t=${Date.now()}`;
    document.head.appendChild(script);
  }
  async function refreshSchoolCalendar(date,today,token){
    try{
      const rows=GCIContent.parseCalendar(await fetchText(calendarLive,8000));
      if(token!==generation||!data?.staticContent||data.date!==date||data.today!==today)return;
      lastLiveCalendarRows=rows;
      const calendar=GCIContent.schoolCalendar(rows,date,today,'ready');
      const next=GCIContent.payload(staticBundle,date,today,calendar);
      const changed=next.instructionalDay!==data.instructionalDay||next.todayInstructionalDay!==data.todayInstructionalDay;
      data.schoolCalendar=calendar;data.instructionalDay=next.instructionalDay;data.todayInstructionalDay=next.todayInstructionalDay;data.qotdStatus=next.qotdStatus;
      renderLessonBrowser();if(changed||!data.instructionalDay)renderContent();
      renderSchoolNotices();renderCourses();tick();
      staticState.calendar='updated';reportStatic();
    }catch{
      if(token!==generation||!data?.staticContent||data.date!==date)return;
      staticState.calendar=data.schoolCalendar?.status==='snapshot'?'saved copy':'unavailable';reportStatic();
    }
  }
  async function refreshStatic(){
    if(inflight)return;
    inflight=true;lastAttempt=Date.now();$('refresh').disabled=true;setDateBusy(true);
    const token=++generation; ++courseGeneration;
    const requested=selectedDate;
    const results=await Promise.allSettled([
      readLessonText().then(text=>GCIContent.validate(JSON.parse(text))),
      fetchText(calendarSnapshot).then(GCIContent.parseCalendar)
    ]);
    if(token!==generation)return;
    if(results[0].status==='fulfilled')staticBundle=results[0].value;
    if(results[1].status==='fulfilled')calendarRows=results[1].value;
    if(!staticBundle){
      inflight=false;$('refresh').disabled=false;setDateBusy(false);
      staticState=null;
      if(privateLessons){status('Private lessons unavailable · Refresh to try again.','error');renderCourses();return;}
      refreshSheet();return;
    }
    const today=GCI.localParts(new Date(),staticBundle.timezone).date,date=requested||today;
    const savedRows=lastLiveCalendarRows||calendarRows;
    const calendar=savedRows?GCIContent.schoolCalendar(savedRows,date,today,'snapshot'):{date,status:'error',events:[],closed:false,todayClosed:false};
    staticState={content:results[0].status==='fulfilled'?'ready':'saved',courses:'loading',calendar:savedRows?'saved copy':'unavailable'};
    // Only static public records are used for lesson content; live data loads independently.
    apply(GCIContent.payload(staticBundle,date,today,calendar));
    inflight=false;$('refresh').disabled=false;setDateBusy(false);reportStatic();
    refreshCoursework(date);refreshSchoolCalendar(date,today,token);
  }
  let contentCheck=false,lastContentRaw='';
  async function checkPublishedContent(){
    if(contentCheck||inflight||preview||useSheet||!staticBundle||!data?.staticContent||document.hidden)return;
    contentCheck=true;const token=generation,date=data.date;
    try{const raw=await readLessonText();if(token!==generation||inflight||data?.date!==date||!data.staticContent||raw===lastContentRaw)return;
      const next=GCIContent.validate(JSON.parse(raw));lastContentRaw=raw;
      if(JSON.stringify(next)===JSON.stringify(staticBundle))return;
      staticBundle=next;const current=GCIContent.payload(next,date,data.today||date,data.schoolCalendar);current.courses=data.courses;apply(current);staticState.content='ready';reportStatic();
    }catch{/* Keep the last valid content when a deployment or network request is incomplete. */}finally{contentCheck=false;}
  }
  function refresh(){
    if(inflight)return;
    if(preview){apply(GCI.sample(new Date(),selectedDate));status('PREVIEW · Sample activities and fictional assignments. Not connected to live data.','preview');return;}
    if(typeof GCIContent==='undefined'&&privateLessons){status('Private lesson interface could not load · Refresh to try again.','error');return;}
    if(useSheet||typeof GCIContent==='undefined'){staticState=null;refreshSheet();return;}
    refreshStatic();
  }
  function refreshSheet(){
    if(inflight)return;
    if(preview){apply(GCI.sample(new Date(),selectedDate));status('PREVIEW · Sample activities and fictional assignments. Not connected to live data.','preview');return;}
    if(!feedUrl){status('Class content feed is not connected.');renderContent();renderCourses();return;}
    inflight=true;lastAttempt=Date.now();$('refresh').disabled=true;setDateBusy(true);status('Refreshing class content…');
    const token=++generation,requestDate=selectedDate,script=document.createElement('script');
    ++courseGeneration;let finished=false;
    function cleanup(){finished=true;clearTimeout(timeout);script.remove();inflight=false;$('refresh').disabled=false;setDateBusy(false);}
    function fail(message){if(finished)return;cleanup();const today=GCI.localParts(new Date(),data?.timezone||'America/Detroit').date;selectedDate=data?.date&&data.date!==today?data.date:'';$('date-picker').value=data?.date||today;tick();status(typeof message==='string'?message:data?'Connection unavailable · Showing previously loaded content.':'Could not connect · Try refreshing or check Google Classroom.','error');}
    const timeout=setTimeout(fail,20000);
    window.gciDashboardFeed=payload=>{
      if(finished||token!==generation)return;
      if(payload.requestId!==String(token))return;
      if(requestDate&&payload.date&&payload.date!==requestDate){fail('Update the Apps Script feed for date navigation. Showing the previously loaded date.');return;}
      try{if(payload.error)throw new Error(payload.error);apply(payload);saveSnapshot(payload);cleanup();status('Sheet fallback · Loading Classroom deadlines…');refreshCoursework(data.date);}catch{fail();}
    };
    script.onerror=fail;
    if(schoolContext){const run=schoolRun();if(!run){fail();return;}run.withSuccessHandler(window.gciDashboardFeed).withFailureHandler(fail).getDashboardData('content',requestDate,String(token));return;}
    script.src=`${feedUrl}?callback=gciDashboardFeed&mode=content&requestId=${token}${requestDate?'&date='+encodeURIComponent(requestDate):''}&t=${Date.now()}`;document.head.appendChild(script);
  }
  function setDateBusy(busy){['date-previous','date-next','date-today','date-picker','published-lesson-date'].forEach(id=>$(id).disabled=busy);}
  function chooseDate(value){if(inflight||!GCI.validDate(value))return;const today=GCI.localParts(new Date(),data?.timezone||'America/Detroit').date;selectedDate=value===today?'':value;const url=new URL(location.href);if(selectedDate)url.searchParams.set('date',selectedDate);else url.searchParams.delete('date');if(schoolContext){window.google?.script?.history?.replace(null,selectedDate?{date:selectedDate}:{},'');}else history.replaceState(null,'',url);refresh();}
  $('date-previous').onclick=()=>chooseDate(GCI.addDays(data?.date||GCI.localParts(new Date()).date,-1));
  $('date-next').onclick=()=>chooseDate(GCI.addDays(data?.date||GCI.localParts(new Date()).date,1));
  $('date-today').onclick=()=>chooseDate(GCI.localParts(new Date(),data?.timezone||'America/Detroit').date);
  $('date-picker').onchange=()=>chooseDate($('date-picker').value);
  $('published-lesson-date').onchange=()=>{const date=$('published-lesson-date').value;if(date)chooseDate(date);};
  $('refresh').onclick=refresh;
  $('timer-open').onclick=()=>{renderCountdown();openCountdown();};
  $('timer-close').onclick=()=>$('countdown-dialog').close();
  $('countdown-dialog').onclose=()=>{stopTimerDrag();$('timer-open').setAttribute('aria-expanded','false');$('timer-phase-notice').hidden=true;};
  $('timer-center').onclick=centerCountdown;
  $('timer-drag-handle').onpointerdown=event=>{
    if(event.button!==0||event.isPrimary===false)return;
    const rect=$('countdown-dialog').getBoundingClientRect();
    timerDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
    event.preventDefault();event.currentTarget.focus();event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.classList.add('dragging');
  };
  $('timer-drag-handle').onpointermove=event=>{if(timerDrag?.id===event.pointerId)positionCountdown(timerDrag.left+event.clientX-timerDrag.x,timerDrag.top+event.clientY-timerDrag.y);};
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>$('timer-drag-handle').addEventListener(name,stopTimerDrag));
  $('timer-drag-handle').onkeydown=event=>{
    if(event.key==='Home'){event.preventDefault();centerCountdown();return;}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},direction=directions[event.key];
    if(!direction)return;event.preventDefault();
    const rect=$('countdown-dialog').getBoundingClientRect(),step=event.shiftKey?30:10;
    positionCountdown(rect.left+direction[0]*step,rect.top+direction[1]*step);
  };
  window.addEventListener('resize',()=>{if(timerLocation&&$('countdown-dialog').open)positionCountdown(timerLocation.x,timerLocation.y);});
  document.querySelectorAll('[data-add-seconds]').forEach(button=>button.onclick=()=>{
    const seconds=Number(button.dataset.addSeconds);
    if(countdown.snapshot().remaining+seconds>10800)return;
    countdown.add(seconds);timerNotified=false;renderCountdown();
  });
  $('timer-minutes').onchange=()=>configureCountdown(Number($('timer-minutes').value));
  document.querySelectorAll('[data-minutes]').forEach(button=>button.onclick=()=>configureCountdown(Number(button.dataset.minutes)));
  $('timer-toggle').onclick=()=>{if(!$('timer-minutes').checkValidity()){$('timer-minutes').reportValidity();return;}if(countdown.snapshot().running)countdown.pause();else{countdown.start();timerNotified=false;}renderCountdown();};
  $('timer-reset').onclick=()=>{countdown.reset();timerNotified=false;renderCountdown();};
  $('activity-panel').addEventListener('click',event=>{
    const button=event.target.closest?.('[data-focus-panel]');
    if(!button||!['task','criteria','support'].includes(button.dataset.focusPanel))return;
    focusPanel=button.dataset.focusPanel;renderContent();
    $('activity-panel').querySelector(`[data-focus-panel="${focusPanel}"]`)?.focus();
  });
  $('assignment-session').onchange=event=>{assignmentSession=event.target.value;openCourses.clear();renderCourses();};
  document.addEventListener('pointerdown',()=>{if(sound&&!soundContext){try{soundContext=new (window.AudioContext||window.webkitAudioContext)();soundContext.resume().catch(()=>{});}catch{}}});
  $('dismiss-announcement').onclick=()=>{$('announcement').hidden=true;$('timer-phase-notice').hidden=true;clearTimeout(announcementTimer);};
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){const announcementVisible=!$('announcement').hidden;$('announcement').hidden=true;$('timer-phase-notice').hidden=true;clearTimeout(announcementTimer);if(!announcementVisible&&$('countdown-dialog').open)$('countdown-dialog').close();}});
  $('deeper').onclick=()=>{const content=$('deeper-content');if(content){content.hidden=!content.hidden;$('deeper').textContent=content.hidden?'Go deeper':'Hide deeper question';}};
  function syncPresentationControls(){
    const active=!!document.fullscreenElement;
    $('presentation-controls').hidden=!active;
    $('fullscreen').textContent=active?'Exit full screen':'Full screen';
  }
  $('fullscreen').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch{status('Use your browser’s full-screen command if full screen is blocked.','error');}};
  $('presentation-timer').onclick=()=>{renderCountdown();openCountdown();};
  $('presentation-exit').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();};
  document.addEventListener('fullscreenchange',syncPresentationControls);
  const tabs=[...document.querySelectorAll('[data-tab]')];
  tabs.forEach((button,i)=>{button.onclick=()=>{manualTabPhaseKey=currentPhase()?.key||'outside';selectTab(button.dataset.tab);};button.onkeydown=event=>{let index;if(event.key==='ArrowRight')index=(i+1)%tabs.length;else if(event.key==='ArrowLeft')index=(i+tabs.length-1)%tabs.length;else if(event.key==='Home')index=0;else if(event.key==='End')index=tabs.length-1;else return;event.preventDefault();tabs[index].focus();manualTabPhaseKey=currentPhase()?.key||'outside';selectTab(tabs[index].dataset.tab);};});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();renderCountdown();if(!inflight)refresh();}});
  feedUrl=GCI.validFeed(store.get('gci.dashboard.feed'))||defaultFeedUrl;preview=new URLSearchParams(location.search).get('preview')==='1';
  if(schoolContext){preview=false;document.querySelector('.assignment-jump').addEventListener('click',e=>{e.preventDefault();$('classroom-assignments').scrollIntoView();$('classroom-assignments').focus();});}
  const linkedDate=schoolContext?schoolContext.date:new URLSearchParams(location.search).get('date');if(GCI.validDate(linkedDate))selectedDate=linkedDate;
  if(!preview&&useSheet&&!selectedDate)restoreSnapshot();
  refresh();tick();renderCountdown();setInterval(tick,1000);setInterval(renderCountdown,250);setInterval(refresh,300000);setInterval(checkPublishedContent,45000);
}
