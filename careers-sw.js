/* Versioned, coherent offline shell. Never cache live job records. */
const VERSION='v17';
const CACHE='gll-careers-shell-'+VERSION;
const ROOT=new URL('./',self.location.href);
const PAGE=new URL('careers.html',ROOT).href;
const ASSETS=['styles.css','careers/careers.css?v=20261229-quickstart','careers/validation.js?v=20261218-remote','careers/search.js?v=20261218-remote','careers/render.js','careers/storage.js','careers/sharing.js','careers/app.js','careers/manifest.webmanifest','careers/career-icon.svg','careers/resume-starter.txt','favicon.svg'].map(p=>new URL(p,ROOT).href);
const SHELL=[PAGE,...ASSETS];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{await cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})))}catch(error){await caches.delete(CACHE);throw error}await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('gll-careers-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==ROOT.origin)return;
  const bare=url.origin+url.pathname;
  const shellKey=SHELL.includes(url.href)?url.href:bare;
  if(!SHELL.includes(shellKey))return;
  // Network-first avoids pinning users to old code. The fallback is the complete installed snapshot,
  // not a mix of assets updated independently. Job data is deliberately excluded from SHELL.
  event.respondWith((async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);try{const response=await fetch(request,{signal:controller.signal,cache:'no-cache'});if(response.ok)return response;throw Error('Shell fetch failed')}catch(error){const cached=await caches.open(CACHE).then(cache=>cache.match(shellKey));return cached||Response.error()}finally{clearTimeout(timer)}})());
});
