/* Rich editing backed by Markdown strings, with original source preserved until edited. */
const GCIRichEditor=(()=>{
  const M=GCIMarkdown;
  const tick=String.fromCharCode(96);
  const textNode=n=>M.literal(n.textContent.replace(/\u00a0/g,' '));
  function serialize(root,structured=false){
    function children(n){return Array.from(n.childNodes).map(walk).join('');}
    function walk(n){
      if(n.nodeType===3)return textNode(n);
      if(n.nodeType!==1)return '';
      const tag=n.tagName.toLowerCase();
      if(tag==='br')return '\n';
      if(['script','style','iframe','object','img','svg','video','audio'].includes(tag))return '';
      const content=children(n);
      if(tag==='pre'&&!structured){
        let fence=tick.repeat(3);while(n.textContent.includes(fence))fence+=tick;
        return '\n'+fence+'\n'+n.textContent.replace(/\n$/,'')+'\n'+fence+'\n';
      }
      if(tag==='code'){let fence=tick;while(n.textContent.includes(fence))fence+=tick;return fence+n.textContent+fence;}
      if(['b','strong','i','em','s','strike','del'].includes(tag)){
        const marker=['b','strong'].includes(tag)?'**':['i','em'].includes(tag)?'*':'~~';
        return content.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,a,b,c)=>a+(b?marker+b+marker:'')+c);
      }
      if(tag==='a'){const link=M.url(n.getAttribute('href'));return link&&content?'['+content+']('+link+')':content;}
      if(!structured&&/^h[1-6]$/.test(tag))return '\n'+'#'.repeat(Math.max(1,Number(tag[1])-2))+' '+content.trim()+'\n';
      if(!structured&&tag==='blockquote')return '\n'+content.trim().split('\n').map(l=>'> '+l).join('\n')+'\n';
      if(tag==='ul'||tag==='ol'){
        const items=Array.from(n.children).filter(c=>c.tagName==='LI');
        return '\n'+items.map((li,i)=>(structured?'':tag==='ol'?(i+1)+'. ':'- ')+children(li).trim()).join('\n')+'\n';
      }
      if(['p','div','li','h1','h2','h3','h4','h5','h6'].includes(tag))return (structured?'':'\n')+content.replace(/\n$/,'')+(structured?'\n':'\n\n');
      return content;
    }
    return children(root).replace(/^\n+|\n+$/g,'');
  }
  function mount(box,source,field){
    const structured=field.kind!=='area',single=field.kind==='text',wrap=document.createElement('div');wrap.className='rich-editor';
    source.classList.add('rich-source');source.rows=structured?2:5;
    const modes=document.createElement('div');modes.className='rich-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label',field.label+' editing mode');
    const toolbar=document.createElement('div');toolbar.className='rich-tools';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label',field.label+' formatting');
    const visual=document.createElement('div');visual.className='rich-visual lesson-markdown';visual.id=source.id+'-visual';visual.contentEditable='true';visual.setAttribute('role','textbox');visual.setAttribute('aria-label',field.label+' visual editor');visual.setAttribute('aria-multiline',String(!single));visual.spellcheck=true;
    function render(){visual.innerHTML=structured?M.lineView(source.value):M.block(source.value);}
    let selection=null,mode='visual';
    const remember=()=>{const s=window.getSelection();if(s.rangeCount&&visual.contains(s.anchorNode)&&visual.contains(s.focusNode))selection=s.getRangeAt(0).cloneRange();};
    for(const e of ['keyup','mouseup','touchend','focusout'])visual.addEventListener(e,remember);
    function sync(){source.value=serialize(visual,structured);source.dispatchEvent(new Event('input',{bubbles:true}));}
    visual.addEventListener('input',sync);
    visual.addEventListener('drop',e=>e.preventDefault());
    visual.addEventListener('paste',e=>{
      e.preventDefault();
      const value=e.clipboardData.getData('text/plain');
      const clean=single?value.replace(/\r?\n/g,' '):value;
      document.execCommand('insertHTML',false,structured?M.lineView(clean):M.block(clean));sync();
    });
    visual.addEventListener('keydown',e=>{if(single&&e.key==='Enter')e.preventDefault();});
    visual.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});
    function button(parent,label,title,run){
      const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=run;parent.append(b);return b;
    }
    function command(name,value){
      visual.focus();
      if(selection&&visual.contains(selection.commonAncestorContainer)){const s=window.getSelection();s.removeAllRanges();s.addRange(selection);}
      document.execCommand('styleWithCSS',false,false);
      document.execCommand(name,false,value);remember();sync();
    }
    const visualButton=button(modes,'Visual','Visual editing for '+field.label,()=>switchMode('visual'));
    const mdButton=button(modes,'Markdown','Markdown editing for '+field.label,()=>switchMode('markdown'));
    function switchMode(next,focus=true){
      if(next==='visual'){render();selection=null;}
      mode=next;source.hidden=next==='visual';visual.hidden=next!=='visual';toolbar.hidden=next!=='visual';visualButton.setAttribute('aria-pressed',String(next==='visual'));mdButton.setAttribute('aria-pressed',String(next==='markdown'));
      box.querySelector('label').htmlFor=next==='visual'?visual.id:source.id;
      if(focus)(next==='visual'?visual:source).focus();
    }
    button(toolbar,'B','Bold',()=>command('bold')).style.fontWeight='800';
    button(toolbar,'I','Italic',()=>command('italic')).style.fontStyle='italic';
    button(toolbar,'S','Strikethrough',()=>command('strikeThrough')).style.textDecoration='line-through';
    if(!structured){
      button(toolbar,'Heading','Heading',()=>command('formatBlock','h3'));
      button(toolbar,'• List','Bulleted list',()=>command('insertUnorderedList'));
      button(toolbar,'1. List','Numbered list',()=>command('insertOrderedList'));
      button(toolbar,'Quote','Block quote',()=>command('formatBlock','blockquote'));
      button(toolbar,'Code block','Code block',()=>command('formatBlock','pre'));
    }
    button(toolbar,'Link','Add HTTPS link',()=>{
      const href=window.prompt('Enter an HTTPS link:','https://');
      if(href===null)return;const safe=M.url(href);
      if(!safe){window.alert('Please use a valid HTTPS address.');return;}
      command('createLink',safe);
    });
    button(toolbar,'Code','Inline code',()=>{
      visual.focus();if(selection&&visual.contains(selection.commonAncestorContainer)){const s=window.getSelection();s.removeAllRanges();s.addRange(selection);}
      const selected=window.getSelection().toString();if(selected)command('insertHTML','<code>'+M.esc(selected)+'</code>');
    });
    button(toolbar,'Clear','Clear inline formatting',()=>command('removeFormat'));
    wrap.append(modes,toolbar,visual,source);box.append(wrap);
    switchMode('visual',false);
  }
  return {mount,serialize};
})();
