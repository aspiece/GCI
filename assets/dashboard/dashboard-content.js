// Public, versioned lesson content. No Classroom credentials, roster data or raw sheet rows.
const GCIContent = (() => {
  const courseNames=['1st Session','2nd Session','3rd Session','Career Essentials','Career Exploration'];
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
  const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const keys=(x,names)=>plain(x)&&Object.keys(x).every(k=>names.includes(k))&&names.every(k=>own(x,k));
  const strings=(x,names)=>names.every(n=>typeof x[n]==='string');
  const https=x=>x===''||(typeof x==='string'&&/^https:\/\//i.test(x));
  const strArray=x=>Array.isArray(x)&&x.every(y=>typeof y==='string');
  const minutes=x=>{if(typeof x!=='string'||!/^\d{2}:\d{2}$/.test(x))return NaN;const [h,m]=x.split(':').map(Number);return h<24&&m<60?h*60+m:NaN;};
  const target=x=>keys(x,['shared','third'])&&strings(x,['shared','third']);
  const starter=x=>x===null||(keys(x,['lens','topic','csFocus','prompt','context','techIcon','iconRole','iconContribution','goDeeper'])&&Object.values(x).every(v=>typeof v==='string'));
  const plan=x=>x===null||(keys(x,['title','task','steps','criteria','hint','helpRoutine','resourceUrl','resourceLabel','resources'])&&strings(x,['title','task','hint','helpRoutine','resourceUrl','resourceLabel'])&&strArray(x.steps)&&strArray(x.criteria)&&https(x.resourceUrl)&&Array.isArray(x.resources)&&x.resources.every(y=>keys(y,['url','label'])&&strings(y,['url','label'])&&https(y.url)));
  const brain=x=>x===null||(keys(x,['title','category','instructions','returnCue','duration','alternative','resourceUrl'])&&strings(x,['title','category','instructions','returnCue','alternative','resourceUrl'])&&https(x.resourceUrl)&&Number.isFinite(x.duration)&&x.duration>0);
  const qotd=x=>x===null||(keys(x,['mode','title','question','code','choices','answer','explanation','discussion','sourceUrl'])&&strings(x,['mode','title','question','code','answer','explanation','discussion','sourceUrl'])&&['debug','codehs'].includes(x.mode)&&strArray(x.choices)&&https(x.sourceUrl));
  const exit=x=>x===null||(keys(x,['title','prompt','instructions','responseUrl'])&&strings(x,['title','prompt','instructions','responseUrl'])&&https(x.responseUrl));
  const defaultQuickLinks=()=>[{label:'Python Concepts (PDF)',url:'https://geneseelearninglab.com/cheatsheets/Python_Concepts_Classroom_Reference.pdf'}];
  function normalizedHttpsUrl(value){
    const raw=String(value).trim();
    if(typeof URL!=='undefined'){
      const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)throw Error('Invalid URL');return u.href;
    }
    // Apps Script V8 does not expose the Web URL API. Accept canonical HTTPS
    // addresses, with an ASCII DNS/IP host, optional port, path/query/fragment.
    const m=raw.match(/^https:\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:.]+\])(?::(\d{1,5}))?([/?#][^\s\\\x00-\x1f\x7f]*)?$/i);
    if(!m||m[2]&&Number(m[2])>65535)throw Error('Invalid URL');
    const port=m[2]&&Number(m[2])!==443?':'+m[2]:'',suffix=m[3]||'/';
    return 'https://'+m[1].toLowerCase()+port+(suffix[0]==='/'?suffix:'/'+suffix);
  }
  function validateQuickLinks(items){
    if(!Array.isArray(items)||items.length>20)throw Error('Quick Links must contain 0–20 links.');
    const seen=new Set();return items.map((item,i)=>{
      if(!keys(item,['label','url'])||!strings(item,['label','url'])||!item.label.trim()||item.label.trim().length>100||item.url.length>2048)throw Error('Quick Link '+(i+1)+' needs a label and a valid HTTPS URL.');
      let href;try{href=normalizedHttpsUrl(item.url);}catch{throw Error('Quick Link '+(i+1)+' needs an HTTPS URL without credentials.');}
      if(seen.has(href))throw Error('Quick Link '+(i+1)+' must use a unique HTTPS URL.');
      seen.add(href);return {label:item.label.trim(),url:href};
    });
  }
  const quickLinks=bundle=>own(bundle||{},'quickLinks')?validateQuickLinks(bundle.quickLinks):defaultQuickLinks();
  function validate(bundle){
    if(!keys(bundle,['schemaVersion','updatedAt','title','timezone','sessions','phases','brainAlternates','days',...(own(bundle||{},'quickLinks')?['quickLinks']:[])])||bundle.schemaVersion!==1||!iso(bundle.updatedAt)||typeof bundle.title!=='string'||bundle.timezone!=='America/Detroit'||!Array.isArray(bundle.sessions)||bundle.sessions.length!==3||!Array.isArray(bundle.phases)||bundle.phases.length!==5||!plain(bundle.days)||!Object.keys(bundle.days).length||!Array.isArray(bundle.brainAlternates))throw Error('Invalid classroom content manifest');
    if(!bundle.phases.every(p=>keys(p,['name','minutes','icon','message'])&&strings(p,['name','icon','message'])&&Number.isInteger(p.minutes)&&p.minutes>0))throw Error('Invalid phase schedule');
    quickLinks(bundle);
    const total=bundle.phases.reduce((n,p)=>n+p.minutes,0);
    if(!bundle.sessions.every((s,i)=>keys(s,['name','start','end'])&&s.name===courseNames[i]&&minutes(s.end)-minutes(s.start)===total))throw Error('Invalid session schedule');
    for(const [date,d] of Object.entries(bundle.days)){
      if(!iso(date)||!keys(d,['instructionalDay','learningTargets','focusPlans','starter','qotd','brain','exit','reminders'])||typeof d.instructionalDay!=='boolean'||!target(d.learningTargets)||!keys(d.focusPlans,['shared','third'])||!plan(d.focusPlans.shared)||!plan(d.focusPlans.third)||!starter(d.starter)||!qotd(d.qotd)||!brain(d.brain)||!exit(d.exit)||!Array.isArray(d.reminders)||!d.reminders.every(x=>keys(x,['title','message'])&&strings(x,['title','message'])))throw Error('Invalid classroom content for '+date);
      if(date>bundle.updatedAt&&d.qotd&&(d.qotd.answer||d.qotd.explanation))throw Error('Future answer key cannot be published');
    }
    if(!bundle.brainAlternates.every(x=>keys(x,['date','value'])&&iso(x.date)&&x.value!==null&&brain(x.value)))throw Error('Invalid brain break alternatives');
    return bundle;
  }
  const empty=()=>({instructionalDay:false,learningTargets:{shared:'',third:''},focusPlans:{shared:null,third:null},starter:null,qotd:null,brain:null,exit:null,reminders:[]});
  function payload(bundle,date,today,calendar={status:'loading',events:[],closed:false,todayClosed:false},coursesStatus='loading'){
    if(!iso(date)||!iso(today))throw Error('Invalid requested date');
    const selected=own(bundle.days,date)?bundle.days[date]:empty();
    const current=own(bundle.days,today)?bundle.days[today]:empty();
    return {...selected,version:1,date,today,todayInstructionalDay:current.instructionalDay&&!calendar.todayClosed,
      instructionalDay:selected.instructionalDay&&!calendar.closed,timezone:bundle.timezone,title:bundle.title,generatedAt:bundle.updatedAt+'T00:00:00Z',
      quickLinks:quickLinks(bundle),staticContent:true,feedRevision:'json-v1',qotdStatus:!selected.instructionalDay||calendar.closed?'non_instructional_day':selected.qotd?'ready':'missing_row',
      learningTarget:selected.learningTargets.shared,sessions:bundle.sessions,phases:bundle.phases,schoolCalendar:calendar,
      brainPool:bundle.brainAlternates.filter(x=>x.date!==date).map(x=>x.value),
      courses:courseNames.map(name=>({name,status:coursesStatus,assignments:[]}))};
  }
  function csvRows(text){
    const rows=[];let row=[],field='',quoted=false;
    text=String(text).replace(/^\uFEFF/,'');
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=c;continue;}
      if(c==='"'&&!field){quoted=true;continue;}
      if(c===','){row.push(field);field='';continue;}
      if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(Boolean))rows.push(row);row=[];field='';continue;}
      field+=c;
    }
    if(quoted)throw Error('Unclosed CSV field');
    if(field||row.length){row.push(field);rows.push(row);}
    return rows;
  }
  function calendarDate(value){
    const v=String(value||'').trim();if(iso(v))return v;
    const m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(m){const d=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');return iso(d)?d:'';}
    const month=v.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
    if(month){const n=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(month[1].slice(0,3).toLowerCase())+1;const d=month[3]+'-'+String(n).padStart(2,'0')+'-'+month[2].padStart(2,'0');return iso(d)?d:'';}
    return '';
  }
  function parseCalendar(csv){
    const rows=csvRows(csv),headers=(rows.shift()||[]).map(x=>x.trim().toLowerCase());
    const column=(...aliases)=>headers.findIndex(x=>aliases.includes(x));
    const di=column('date','event date','date (yyyy-mm-dd)','start date'),ei=column('event','type','event type','event name'),si=column('school','school name','district','school district'),yi=column('school year','academic year');
    if([di,ei,si].some(i=>i<0))throw Error('Calendar headers unavailable');
    const events=rows.map(row=>({date:calendarDate(row[di]),school:String(row[si]||'').trim(),event:String(row[ei]||'').trim(),year:yi<0?'':String(row[yi]||'').trim()})).filter(x=>x.date&&x.school&&x.event);
    if(!events.length)throw Error('Calendar has no valid records');
    return events;
  }
  function schoolCalendar(rows,date,today,status){
    const eventsFor=d=>{
      const year=Number(d.slice(0,4))-(Number(d.slice(5,7))<7?1:0),sy=year+'-'+String(year+1).slice(-2);
      const seen=new Set();
      return rows.filter(x=>x.date===d&&(!x.year||x.year===sy)).map(({school,event})=>({school,event})).filter(x=>{const k=x.school+'|'+x.event;if(seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>a.school.localeCompare(b.school));
    };
    const closed=x=>['genesee career institute','gci','all schools'].includes(x.school.toLowerCase())&&!/half.?day|early (release|dismissal)|virtual/i.test(x.event)&&/no (school|students|regular school)|closed|holiday|winter break|spring break/i.test(x.event);
    const events=eventsFor(date);return {date,status,events,closed:events.some(closed),todayClosed:eventsFor(today).some(closed)};
  }
  function publishedLessons(bundle,calendarRows){
    return Object.entries(bundle?.days||{}).filter(([date,day])=>day.instructionalDay&&(day.starter||day.qotd||day.focusPlans?.shared||day.focusPlans?.third||day.brain||day.exit||day.learningTargets?.shared||day.learningTargets?.third)&&(!calendarRows?.length||!schoolCalendar(calendarRows,date,date,'snapshot').closed)).map(([date,day])=>({date,title:day.qotd?.title||day.focusPlans?.shared?.title||day.focusPlans?.third?.title||day.starter?.topic||day.brain?.title||day.exit?.title||'Published lesson'})).sort((a,b)=>a.date.localeCompare(b.date));
  }
  function lessonNeighbors(entries,date){return {previous:entries.filter(x=>x.date<date).at(-1)||null,next:entries.find(x=>x.date>date)||null};}
  return {validate,validateQuickLinks,quickLinks,publishedLessons,lessonNeighbors,payload,parseCalendar,schoolCalendar,parseCsv:csvRows,iso,courseNames};
})();
if(typeof module!=='undefined')module.exports=GCIContent;
