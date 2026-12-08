'use strict';
const DeadlinePlanner = (() => {
  const days = (date,n) => new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
  const tz = 'America/Detroit';
  const formatter = new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'});
  function localDate(time){
    const p=Object.fromEntries(formatter.formatToParts(time).map(x=>[x.type,x.value]));
    return p.year+'-'+p.month+'-'+p.day;
  }
  function weeks(today){
    const day=new Date(today+'T12:00:00Z').getUTCDay();
    const monday=days(today,-((day+6)%7));
    return ['Last week','This week','Next week'].map((label,i)=>{
      const start=days(monday,(i-1)*7);
      return {label,start,end:days(start,7)};
    });
  }
  function link(value){
    try{const u=new URL(value);return u.origin==='https://classroom.google.com'&&/^\/c\/[^/]+\/a\/[^/]+(?:\/|$)/.test(u.pathname)?u.href:'';}catch{return '';}
  }
  function group(ranges,courses,name){
    const names=[name];
    const rows=new Map(),problem=[];
    for(const name of names){
      const entries=courses.map(window=>window.find(x=>x.name===name));
      if(entries.some(x=>!x||x.status!=='ready'||!Array.isArray(x.assignments)))problem.push(name);
      for(const course of entries){
        for(const a of Array.isArray(course?.assignments)?course.assignments:[]){
          if(!a||typeof a.title!=='string')continue;
          const timestamp=Date.parse(a.dueAt),date=Number.isFinite(timestamp)?localDate(timestamp):a.dueDate;
          if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date))continue;
          const url=link(a.url),key=JSON.stringify([name,url||a.title,date]);
          rows.set(key,{title:a.title,date,name,url});
        }
      }
    }
    const sorted=[...rows.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title));
    return {problem,weeks:ranges.map(w=>({...w,items:sorted.filter(a=>a.date>=w.start&&a.date<w.end)}))};
  }
  return {days,localDate,weeks,group,link};
})();
if(typeof module!=='undefined')module.exports=DeadlinePlanner;
if(typeof document!=='undefined'){
  const el=id=>document.getElementById(id);
  const dropdown=el('deadline-session'),student=el('deadline-weeks'),essentials=el('essentials-weeks'),status=el('deadline-status');
  const storageKey='gci.dashboard.studentSession';
  const allowed=['1st Session','2nd Session','3rd Session'];
  try{const stored=localStorage.getItem(storageKey);if(allowed.includes(stored))dropdown.value=stored;}catch{}
  let nextId=0,generation=0,result=null,inFlightKey='',preview=false;
  const pending=new Map();
  window.gciDashboardCoursesFeed=payload=>{if(payload)pending.get(payload.requestId)?.(payload);};
  function request(feed,date){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script'),id=String(++nextId);
      const timer=setTimeout(()=>finish(),90000);
      function finish(payload){
        if(!pending.delete(id))return;
        clearTimeout(timer);script.remove();
        if(payload?.date===date&&Array.isArray(payload.courses)&&!payload.error)resolve(payload.courses);
        else reject(new Error('Deadlines unavailable'));
      }
      pending.set(id,finish);
      script.onerror=()=>finish();
      const url=new URL(feed);
      url.search=new URLSearchParams({callback:'gciDashboardCoursesFeed',mode:'courses',requestId:id,date,t:String(Date.now())});
      script.src=url.href;
      document.head.appendChild(script);
    });
  }
  const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
  const dateLabel=date=>dateFormat.format(new Date(date+'T12:00:00Z'));
  const create=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n;};
  function renderCourse(container,name,ranges,courses,empty){
    const grouped=DeadlinePlanner.group(ranges,courses||[],name);
    container.replaceChildren();
    grouped.weeks.forEach((week,i)=>{
      const section=create('section','');
      section.className='planner-week'+(i===1?' current':'');
      section.append(create('h4',week.label),create('small',dateLabel(week.start)+' to '+dateLabel(DeadlinePlanner.days(week.end,-1))));
      if(!week.items.length)section.append(create('p',empty||((grouped.problem.length||!courses)?'Check Google Classroom for deadlines.':'No assignments due.')));
      else{
        const list=create('ul','');
        for(const item of week.items){
          const li=create('li',''),title=create(item.url?'a':'span',item.title);
          if(item.url){title.href=item.url;title.target='_blank';title.rel='noopener noreferrer';}
          li.append(title,create('small','Due '+dateLabel(item.date)));list.append(li);
        }
        section.append(list);
      }
      container.append(section);
    });
    return grouped.problem.length>0;
  }
  function render(){
    const ranges=DeadlinePlanner.weeks(DeadlinePlanner.localDate(new Date()));
    const ready=result?.week===ranges[1].start?result:null;
    const session=allowed.includes(dropdown.value)?dropdown.value:'';
    el('deadline-session-title').textContent=session?session+' assignments':'Session assignments';
    let sessionIncomplete=false;
    if(session)sessionIncomplete=renderCourse(student,session,ranges,ready?.courses,preview?'Deadlines are not shown in preview.':inFlightKey&&!ready?'Loading…':'');
    else student.replaceChildren(create('p','Choose your session to see its assignments.'));
    const essentialsIncomplete=renderCourse(essentials,'Career Essentials',ranges,ready?.courses,preview?'Deadlines are not shown in preview.':inFlightKey&&!ready?'Loading…':'');
    status.textContent=preview?'Preview mode':inFlightKey?'Updating Classroom deadlines…':ready?.stale?'Could not refresh. Showing previously loaded deadlines.':
      essentialsIncomplete||sessionIncomplete?'Some deadlines are unavailable. Check Google Classroom directly.':'Published assignments with due dates.';
  }
  async function refresh(feed,isPreview){
    const ranges=DeadlinePlanner.weeks(DeadlinePlanner.localDate(new Date()));
    const key=feed+'|'+ranges[1].start;
    if(isPreview||!feed){++generation;inFlightKey='';result=null;preview=!!isPreview;render();return;}
    if(inFlightKey===key)return;
    const token=++generation;inFlightKey=key;preview=false;
    if(result?.key!==key)result=null;
    render();
    const slow=setTimeout(()=>{if(token===generation)status.textContent='Still loading from Google Classroom. You can use the Quick Links while you wait.';},15000);
    const windows=await Promise.allSettled([request(feed,ranges[0].start),request(feed,ranges[2].start)]);
    clearTimeout(slow);
    if(token!==generation)return;
    inFlightKey='';
    if(windows.every(w=>w.status==='rejected')&&result)result.stale=true;
    else result={key,week:ranges[1].start,courses:windows.map(w=>w.status==='fulfilled'?w.value:[]),stale:false};
    render();
  }
  dropdown.addEventListener('change',()=>{try{localStorage.setItem(storageKey,dropdown.value);}catch{}render();});
  window.GCIDeadlines={refresh};
  render();
}
