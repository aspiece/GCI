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
  function group(ranges,courses,session){
    const names=[session,session==='3rd Session'?'Career Exploration':'Career Essentials'];
    const rows=new Map(),problem=[];
    for(const name of names){
      const entries=courses.map(window=>window.find(x=>x.name===name));
      if(entries.some(x=>!x||x.status!=='ready'||!Array.isArray(x.assignments)))problem.push(name);
      for(const course of entries){
        for(const a of course?.assignments||[]){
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
  const dropdown=el('session'),container=el('weeks'),status=el('planner-status'),reload=el('reload');
  const storageKey='gci.dashboard.studentSession';
  const allowed=['1st Session','2nd Session','3rd Session'];
  try{const stored=localStorage.getItem(storageKey);if(allowed.includes(stored))dropdown.value=stored;}catch{}
  let nextId=0,generation=0,last=null;
  const pending=new Map();
  window.gciDashboardCoursesFeed=payload=>{
    if(!payload)return;
    const handle=pending.get(payload.requestId);
    if(handle)handle(payload);
  };
  function request(date){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script'),id=String(++nextId);
      const timer=setTimeout(()=>finish(),15000);
      function finish(payload){
        if(!pending.delete(id))return;
        clearTimeout(timer);script.remove();
        if(payload?.date===date&&Array.isArray(payload.courses)&&!payload.error)resolve(payload.courses);
        else reject(new Error('Deadlines unavailable'));
      }
      pending.set(id,finish);
      script.onerror=()=>finish();
      const url=new URL(window.GCI_DASHBOARD_FEED);
      url.search=new URLSearchParams({callback:'gciDashboardCoursesFeed',mode:'courses',requestId:id,date,t:String(Date.now())});
      script.src=url.href;
      document.head.appendChild(script);
    });
  }
  const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
  const dateLabel=date=>dateFormat.format(new Date(date+'T12:00:00Z'));
  const create=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n;};
  function render(ranges,courses,session){
    const result=DeadlinePlanner.group(ranges,courses,session);
    container.replaceChildren();
    result.weeks.forEach((week,i)=>{
      const section=create('section','');
      section.className='week-card'+(i===1?' current':'');
      section.append(create('h2',week.label),create('p',dateLabel(week.start)+' to '+dateLabel(DeadlinePlanner.days(week.end,-1))));
      if(!week.items.length)section.append(create('p',result.problem.length?'No deadlines could be confirmed for these dates.':'No assignments due.'));
      else{
        const list=create('ul','');
        for(const item of week.items){
          const li=create('li','');
          const title=create(item.url?'a':'span',item.title);
          if(item.url){title.href=item.url;title.target='_blank';title.rel='noopener noreferrer';}
          li.append(title,create('small',dateLabel(item.date)+' · '+item.name));
          list.append(li);
        }
        section.append(list);
      }
      container.append(section);
    });
    return result.problem;
  }
  async function refresh(){
    const token=++generation,session=dropdown.value,ranges=DeadlinePlanner.weeks(DeadlinePlanner.localDate(new Date()));
    reload.disabled=!allowed.includes(session);
    if(!allowed.includes(session)){container.replaceChildren();status.textContent='Choose a session to see deadlines.';return;}
    if(last?.session!==session||last?.week!==ranges[1].start)container.replaceChildren();
    status.textContent='Loading published Classroom deadlines…';
    const windows=await Promise.allSettled([request(ranges[0].start),request(ranges[2].start)]);
    if(token!==generation)return;
    if(windows.every(w=>w.status==='rejected')){
      status.textContent=container.childElementCount?'Could not refresh. Showing previously loaded deadlines.':'Could not load deadlines. Try Refresh or open Google Classroom directly.';
      return;
    }
    const problem=render(ranges,windows.map(w=>w.status==='fulfilled'?w.value:[]),session);
    last={session,week:ranges[1].start};
    status.textContent=problem.length?'Some deadlines could not be loaded. Check Google Classroom for '+problem.join(' and ')+'.':'Deadlines for '+session+'.';
  }
  dropdown.addEventListener('change',()=>{try{localStorage.setItem(storageKey,dropdown.value);}catch{}refresh();});
  reload.addEventListener('click',refresh);
  setInterval(()=>{if(!document.hidden&&dropdown.value)refresh();},300000);
  refresh();
}
