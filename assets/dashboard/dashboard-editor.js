'use strict';
const GCIEditor = (() => {
  const field=(key,label,type='text')=>({key,label,type});
  const fields={
    qotd:[field('title','Challenge title'),field('question','Question','rich'),field('code','Code sample','area')],
    focus:[field('title','Focus title'),field('task','Task','rich'),field('steps','Checklist · one step per line','lines'),field('criteria','Success criteria · one per line','lines'),field('hint','Lesson hint','area'),field('helpRoutine','Help routine','area'),field('resourceLabel','Primary resource label'),field('resourceUrl','Primary resource URL','url')],
    brain:[field('title','Activity title'),field('category','Category'),field('instructions','Mission instructions','area'),field('duration','Timer in minutes','minutes'),field('returnCue','Return cue','area'),field('alternative','Alternative way to participate','area'),field('resourceUrl','Activity resource URL','url')],
    exit:[field('title','Exit ticket title'),field('prompt','Student prompt','rich'),field('instructions','Instructions','area'),field('responseUrl','Response form URL','url')]
  };
  const groups=['shared','third'];
  function url(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
  function sanitize(value){
    if(typeof document==='undefined')return '';
    const input=document.createElement('template'),out=document.createElement('div');
    input.innerHTML=String(value??'').slice(0,16000);
    const ok=new Set(['b','strong','i','em','u','br','p','div','ul','ol','li','a','code','pre','blockquote','h3','h4']);
    const drop=new Set(['script','style','iframe','object','embed','svg','math','form','template','img','video','audio','input','button','link','meta']);
    function copy(n,parent,depth){
      if(depth>28)return;
      if(n.nodeType===3){parent.append(document.createTextNode(n.textContent));return;}
      if(n.nodeType!==1||n.namespaceURI!=='http://www.w3.org/1999/xhtml'||drop.has(n.localName))return;
      const tag=n.localName,link=tag==='a'?url(n.getAttribute('href')):'';
      if(!ok.has(tag)||(tag==='a'&&!link)){for(const c of n.childNodes)copy(c,parent,depth+1);return;}
      const next=document.createElement(tag);
      if(link){next.href=link;next.target='_blank';next.rel='noopener noreferrer';}
      for(const c of n.childNodes)copy(c,next,depth+1);
      parent.append(next);
    }
    for(const n of input.content.childNodes)copy(n,out,0);
    return out.innerHTML;
  }
  function splitFocus(group){return groups.includes(group)?group:'shared';}
  function rawFor(payload,kind,group){
    if(kind==='focus')return payload?.focusPlans?.[splitFocus(group)]||{};
    return payload?.[kind]||{};
  }
  function normalize(kind,raw,clean=sanitize){
    const v={},rich={};
    for(const {key,type} of fields[kind]||[]){
      if(!Object.hasOwn(raw||{},key))continue;
      const val=raw[key];
      if(type==='rich'){const item=val&&typeof val==='object'?val:{text:val};v[key]=String(item.text??'').slice(0,10000);const safe=clean(item.html);if(safe)rich[key]=safe;}
      else if(type==='lines')v[key]=(Array.isArray(val)?val:String(val??'').split(/\r?\n/)).map(x=>String(x).trim().slice(0,600)).filter(Boolean).slice(0,3);
      else if(type==='minutes'){const n=Number(val);if(Number.isFinite(n)&&n>=1&&n<=60)v[key]=Math.round(n);}
      else if(type==='url')v[key]=url(val);
      else v[key]=String(val??'').slice(0,type==='area'?10000:500);
    }
    return Object.keys(v).length?{...v,...(Object.keys(rich).length?{__editorRich:rich}:{})}:null;
  }
  function mergeBlock(kind,base,delta,clean){
    const changed=normalize(kind,delta,clean);
    if(!changed)return base;
    return {...base,...changed};
  }
  function apply(payload,overlay,clean=sanitize){
    if(!payload||!overlay||!payload.instructionalDay)return payload;
    const output={...payload};
    if(payload.qotd)output.qotd=mergeBlock('qotd',payload.qotd,overlay.qotd,clean);
    for(const kind of ['brain','exit'])output[kind]=mergeBlock(kind,payload[kind],overlay[kind],clean);
    const patches=overlay.focus;
    if(patches&&typeof patches==='object'){
      output.focusPlans={...payload.focusPlans};
      for(const group of groups){
        output.focusPlans[group]=mergeBlock('focus',payload.focusPlans?.[group],patches[group],clean);
      }
    }
    return output;
  }
  const clones=obj=>JSON.parse(JSON.stringify(obj));
  function build(host,options={}){
    const mode=document.querySelector('meta[name="gci-teacher-editor"]')?.content==='enabled';
    const pane=document.getElementById('dashboard-edit-pane'),rail=document.getElementById('dashboard-edit-rail');
    if(!mode||!pane||!rail)return null;
    const el=id=>document.getElementById(id),e=(tag,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=content;return n;};
    const memory=new Map();
    const status=el('dashboard-edit-status'),list=el('dashboard-edit-fields');
    let context=null,draft=null,editing=false,source=null,pPreview=false,originKey='',currentlyDirty=false;
    const scope=()=>host.scope()||'default';
    const key=c=>'gci.dashboard.editor.stage.v1:'+scope()+':'+c.date;
    function read(c){try{return memory.get(key(c))||JSON.parse(localStorage.getItem(key(c)))||{};}catch{return memory.get(key(c))||{};}}
    function save(c,v){memory.set(key(c),clones(v));try{localStorage.setItem(key(c),JSON.stringify(v));return true;}catch{return false;}}
    function selectedOverlay(){
      if(editing&&context&&host.current()?.date===context.date&&scope()===originKey)return draft;
      const next=host.current();if(!next)return null;
      return read(next);
    }
    function overlay(payload){
      if(!payload)return payload;
      const v=editing&&context?.date===payload.date&&scope()===originKey?draft:read(payload);
      return apply(payload,pPreview?null:v);
    }
    function paneVisible(show){pane.hidden=!show;document.body.classList.toggle('dashboard-editor-open',show);}
    function close({restoreFocus=true}={}){
      editing=false;context=null;draft=null;source=null;currentlyDirty=false;paneVisible(false);host.redraw();
      if(restoreFocus)el('dashboard-edit-active').focus();
    }
    function block(){
      if(context.kind==='focus'){draft.focus ||= {};return draft.focus[context.group] ||= {};}
      return draft[context.kind] ||= {};
    }
    function set(key,value){block()[key]=value;currentlyDirty=true;host.redraw();status.textContent='Unsaved changes in this edit panel.';}
    function fieldNode(desc,live,draftFields){
      const row=e('div'),label=e('label',desc.label+' '),id='stage-field-'+desc.key,has=Object.hasOwn(draftFields||{},desc.key);
      const value=has?draftFields[desc.key]:live[desc.key];
      label.htmlFor=id;row.className='dashboard-edit-field';
      if(desc.type==='rich'){
        const area=e('div');area.id=id;area.contentEditable='true';area.setAttribute('role','textbox');area.setAttribute('aria-label',desc.label);area.setAttribute('aria-multiline','true');
        area.className='dashboard-edit-rich';
        if(has&&typeof value==='object'&&value?.html)area.innerHTML=sanitize(value.html);else area.textContent=has&&value?.text!==undefined?value.text:String(value??'');
        const format=e('div');format.className='dashboard-edit-format';
        const changed=()=>set(desc.key,{html:sanitize(area.innerHTML),text:area.innerText});
        for(const [label,cmd] of [['Bold','bold'],['Italic','italic'],['Bullets','insertUnorderedList']]){
          const b=e('button',label);b.type='button';
          b.addEventListener('pointerdown',ev=>ev.preventDefault());
          b.addEventListener('click',()=>{if(document.activeElement!==area)area.focus();document.execCommand(cmd,false,null);changed();});
          format.append(b);
        }
        const html=e('button','Edit HTML');html.type='button';
        html.onclick=()=>{source={area,desc,changed};el('dashboard-edit-html').value=sanitize(area.innerHTML);el('dashboard-edit-source').showModal();el('dashboard-edit-html').focus();};format.append(html);
        area.addEventListener('input',changed);
        area.addEventListener('drop',ev=>ev.preventDefault());
        area.addEventListener('paste',ev=>{
          ev.preventDefault();const plain=e('div',ev.clipboardData?.getData('text/plain')||'');
          const safe=sanitize(ev.clipboardData?.getData('text/html')||plain.innerHTML.replace(/\n/g,'<br>'));
          if(safe){document.execCommand('insertHTML',false,safe);changed();}
        });
        row.append(label,format,area);
      }else{
        const area=e(['area','lines'].includes(desc.type)?'textarea':'input');area.id=id;
        if(desc.type==='url')area.type='url';
        if(desc.type==='minutes'){area.type='number';area.min='1';area.max='60';area.step='1';}
        area.value=desc.type==='lines'?(Array.isArray(value)?value.join('\n'):String(value??'')):String(value??'');
        area.addEventListener('input',()=>{if(desc.type==='minutes'&&!area.validity.valid)return;set(desc.key,area.value);});
        row.append(label,area);
      }
      return row;
    }
    function show(){
      if(editing){list.querySelector('input, textarea, [contenteditable]')?.focus();return;}
      const base=host.current(),kind=host.activity(),group=host.group();
      if(!base?.instructionalDay){status.textContent='Choose an instructional date with loaded class content.';return;}
      if(kind==='qotd'&&!base.qotd){status.textContent='No active Python challenge exists for this date. The pilot won’t substitute a fallback.';return;}
      pPreview=false;
      context={kind,group,date:base.date};
      originKey=scope();draft=clones(read(base));editing=true;currentlyDirty=false;
      const live=rawFor(base,kind,group),values=block();
      el('dashboard-edit-title').textContent='Edit '+({qotd:'Daily Starter',focus:'Focus',brain:'Brain Break',exit:'Exit Ticket'}[kind]);
      el('dashboard-edit-context').textContent=base.date+(kind==='focus'?(group==='third'?' · 3rd Session':' · 1st/2nd Session'):'');
      list.replaceChildren(...fields[kind].map(f=>fieldNode(f,live,values)));
      paneVisible(true);host.redraw();
      list.querySelector('input, textarea, [contenteditable]')?.focus();
      status.textContent=kind==='qotd'?'Answer, choices, and reveal explanation remain in the existing feed.':'Editing the existing activity. This pilot saves only in this browser.';
    }
    el('dashboard-edit-active').onclick=show;
    el('dashboard-edit-dismiss').onclick=()=>{close();status.textContent='Edit panel closed. Unsaved changes were discarded.';};
    el('dashboard-edit-base').onclick=()=>{
      if(editing){status.textContent='Save or discard this edit before switching views.';return;}
      pPreview=!pPreview;el('dashboard-edit-base').textContent=pPreview?'View local draft':'Compare with original';
      host.redraw();status.textContent=pPreview?'Showing the original feed, without pilot edits.':'Showing local pilot edits on the dashboard.';
    };
    el('dashboard-edit-form').addEventListener('submit',ev=>{
      ev.preventDefault();
      if(!editing||!context||context.date!==host.current()?.date||scope()!==originKey){close();status.textContent='The date or source changed. Open the edit panel again.';return;}
      const ok=save(context,draft);close();
      status.textContent=ok?'Saved locally. The public dashboard is unchanged.':'Saved for this visit only. The public dashboard is unchanged.';
    });
    el('dashboard-edit-source-form').addEventListener('submit',ev=>{
      ev.preventDefault();if(!source||!editing)return;
      source.area.innerHTML=sanitize(el('dashboard-edit-html').value);source.changed();source=null;el('dashboard-edit-source').close();
    });
    el('dashboard-edit-source-cancel').onclick=()=>el('dashboard-edit-source').close();
    el('dashboard-edit-source').addEventListener('close',()=>{source=null;});
    rail.hidden=false;
    status.textContent='Teacher pilot · local edits only. The public dashboard is unchanged.';
    return {overlay,onContext(){if(!editing)return;const c=host.current();
      if(c?.date!==context.date||scope()!==originKey){close({restoreFocus:false});status.textContent='The date or source changed. Unsaved edits were discarded.';}
    }};
  }
  return {fields,normalize,apply,rawFor,sanitize,build};
})();
if(typeof module!=='undefined')module.exports=GCIEditor;
if(typeof window!=='undefined')window.GCIEditor=GCIEditor;
