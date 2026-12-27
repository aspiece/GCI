/* Safe classroom Markdown subset. No raw HTML, images or executable URLs. */
const GCIMarkdown=(()=>{
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const url=x=>{try{const u=new URL(x);return u.protocol==='https:'?u.href:'';}catch{return '';}};
  const literal=x=>String(x).replace(/[\\\x60*_[\]~]/g,'\\$&');
  function inline(value,depth=0,allowLinks=true){
    const s=String(value??'');if(depth>8)return esc(s);
    let out='',i=0;
    while(i<s.length){
      const tail=s.slice(i);let m;
      if((m=tail.match(/^\\([\\\x60*_[\]~#>.+!-])/)))out+=esc(m[1]);
      else if((m=tail.match(/^(\x60+)(.+?)\1(?!\x60)/)))out+='<code>'+esc(m[2])+'</code>';
      else if(allowLinks&&(m=tail.match(/^\[([^\]\n]+)\]\((https:\/\/[^\s()<>]+)\)/i))&&url(m[2]))out+='<a href="'+esc(url(m[2]))+'" target="_blank" rel="noopener noreferrer">'+inline(m[1],depth+1,false)+'</a>';
      else if((m=tail.match(/^\*\*\*(?=\S)(.+?\S|\S)\*\*\*/)))out+='<strong><em>'+inline(m[1],depth+1,allowLinks)+'</em></strong>';
      else if((m=tail.match(/^(?:\*\*(?=\S)(.+?\S|\S)\*\*|__(?=\S)(.+?\S|\S)__(?!\w))/)))out+='<strong>'+inline(m[1]||m[2],depth+1,allowLinks)+'</strong>';
      else if((m=tail.match(/^(?:\*(?=\S)([^*\n]+?)\*|_(?=\S)([^_\n]+?)_(?!\w))/))&&!(tail[0]==='_'&&i>0&&/\w/.test(s[i-1])))out+='<em>'+inline(m[1]||m[2],depth+1,allowLinks)+'</em>';
      else if((m=tail.match(/^~~(?=\S)(.+?\S|\S)~~/)))out+='<del>'+inline(m[1],depth+1,allowLinks)+'</del>';
      else {out+=s[i]==='\n'?'<br>':esc(s[i]);i++;continue;}
      i+=m[0].length;
    }
    return out;
  }
  const lines=x=>String(x??'').replace(/\r\n?/g,'\n').split('\n');
  const listMatch=s=>s.match(/^\s{0,3}([-+*]|\d+\.)\s+(.+)$/);
  const fence=s=>s.match(/^\s{0,3}(\x60{3,}|~{3,})[\w+-]*\s*$/);
  function block(value){
    const a=lines(value);let out='',i=0;
    while(i<a.length){
      const line=a[i];let m;
      if(!line.trim()){i++;continue;}
      if((m=fence(line))){
        const code=[],char=m[1][0],len=m[1].length;i++;
        while(i<a.length&&!new RegExp('^\\s{0,3}'+char+'{'+len+',}\\s*$').test(a[i]))code.push(a[i++]);
        if(i<a.length)i++;
        out+='<pre><code>'+esc(code.join('\n'))+'</code></pre>';continue;
      }
      if((m=line.match(/^\s{0,3}(#{1,6})\s+(.+)$/))){
        const n=Math.min(6,m[1].length+2);out+='<h'+n+'>'+inline(m[2])+'</h'+n+'>';i++;continue;
      }
      if((m=listMatch(line))){
        const ordered=/\d/.test(m[1]),tag=ordered?'ol':'ul';out+='<'+tag+'>';
        while(i<a.length&&(m=listMatch(a[i]))&&/\d/.test(m[1])===ordered){out+='<li>'+inline(m[2])+'</li>';i++;}
        out+='</'+tag+'>';continue;
      }
      if(/^\s{0,3}>\s?/.test(line)){
        const q=[];while(i<a.length&&/^\s{0,3}>\s?/.test(a[i]))q.push(a[i++].replace(/^\s{0,3}>\s?/,''));
        out+='<blockquote>'+inline(q.join('\n'))+'</blockquote>';continue;
      }
      const p=[a[i++]];
      while(i<a.length&&a[i].trim()&&!fence(a[i])&&!listMatch(a[i])&&!/^\s{0,3}(?:#{1,6}\s|>)/.test(a[i]))p.push(a[i++]);
      out+='<p>'+inline(p.join('\n'))+'</p>';
    }
    return out;
  }
  function lineView(value){return lines(value).map(l=>'<div>'+inline(l)+'</div>').join('');}
  return {esc,url,inline,block,lineView,literal};
})();
if(typeof module!=='undefined')module.exports=GCIMarkdown;
