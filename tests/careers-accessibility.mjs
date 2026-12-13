// Optional browser regression suite. See ACCESSIBILITY.md for installation.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const date='2026-11-28';
const base={employer:'Example Employer',location:'Flint, MI',area:'Genesee County',category:'IT support',type:'Full-time',level:'Entry level',pay:'$20/hour',description:'Help users troubleshoot computers and networking equipment.',source:'Employer posting',checked:date,added:date,experience:'Training provided.',education:'High school diploma.',certifications:[],status:'active',applicationMethod:'Employer application portal',applicationVerified:date,verificationStatus:'verified',applicationEvidence:'official_apply_visible',eligibility:['High school graduates'],features:['Training provided']};
// Synthetic test data is served only by this local server, never written to the live board.
const fixture={schemaVersion:2,approvedHosts:{'Example Employer':['example.com']},updated:date,updatedAt:date+'T17:00:00Z',jobs:[
  {...base,id:'job-test-support',title:'Test support technician',url:'https://example.com/jobs/support'},
  {...base,id:'job-test-intern',title:'Test software internship',url:'https://example.com/jobs/intern',category:'Programming',type:'Internship',level:'Student',education:'College enrollment required.',eligibility:['College students'],features:[]},
  {...base,id:'job-test-network',title:'Test network technician',url:'https://example.com/jobs/network',category:'Networking',level:'Experienced',experience:'Three years required.',eligibility:['Experienced professionals'],verificationStatus:'recheck_pending'},
  {...base,id:'job-test-expired',title:'Expired test role',url:'https://example.com/jobs/expired',deadline:'2026-11-27'},
  {...base,id:'job-test-stale',title:'Stale test role',url:'https://example.com/jobs/stale',checked:'2026-11-20'},
  {...base,id:'job-test-closed',title:'Closed test role',url:'https://example.com/jobs/closed',status:'closed'}
]};
const allowed=new Map([['/careers.html',['careers.html','text/html']],['/styles.css',['styles.css','text/css']],['/careers/validation.js',['careers/validation.js','text/javascript']],['/careers/app.js',['careers/app.js','text/javascript']],['/careers/search.js',['careers/search.js','text/javascript']],['/careers/render.js',['careers/render.js','text/javascript']],['/careers/storage.js',['careers/storage.js','text/javascript']],['/careers/sharing.js',['careers/sharing.js','text/javascript']],['/careers/careers.css',['careers/careers.css','text/css']],['/careers/resume-starter.txt',['careers/resume-starter.txt','text/plain']],['/careers-sw.js',['careers-sw.js','text/javascript']],['/careers/manifest.webmanifest',['careers/manifest.webmanifest','application/manifest+json']],['/careers/career-icon.svg',['careers/career-icon.svg','image/svg+xml']],['/favicon.svg',['favicon.svg','image/svg+xml']]]);
let server,browser,origin;
before(async()=>{
  server=createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/test-text-spacing.css'){res.writeHead(200,{'Content-Type':'text/css','Cache-Control':'no-store'});res.end('* {line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}');return}
    if(pathname==='/careers/jobs.json'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(fixture));return}
    const file=allowed.get(pathname);
    if(!file){res.writeHead(404);res.end();return}
    try{const body=await readFile(new URL('../'+file[0],import.meta.url));res.writeHead(200,{'Content-Type':file[1]});res.end(body)}catch{res.writeHead(404);res.end()}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve))});

async function withPage(fn,options={}){
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',...options});
  try{
    const page=await context.newPage();
    await page.clock.setFixedTime(new Date(date+'T17:00:00Z'));
    await page.goto(origin+'/careers.html');
    await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===4);
    await fn(page);
  }finally{await context.close()}
}
const activeId=page=>page.evaluate(()=>document.activeElement.id);
const count=page=>page.locator('.career-card').count();

test('WCAG axe scan of populated page and expanded qualifications',{timeout:45000},()=>withPage(async page=>{
  const scan=()=>new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
  const initial=await scan();
  assert.deepEqual(initial.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})),[]);
  await page.locator('#advanced summary').click();
  await page.locator('.job-details summary').first().click();
  const expanded=await scan();
  assert.deepEqual(expanded.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})),[]);
}));

test('Keyboard skip links and accessible job controls',{timeout:30000},()=>withPage(async page=>{
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Skip to main content');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Skip to job results');
  await page.keyboard.press('Enter');
  assert.equal(await activeId(page),'job-results');
  const save=page.getByRole('button',{name:/^Save job: Test support technician/});
  await save.focus();await page.keyboard.press('Enter');
  assert.equal(await save.getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.focus),'save');
  assert.equal(await page.getByRole('link',{name:/^View & apply for Test support technician/}).count(),1);
  await page.locator('#saved-view').click();
  assert.equal(await count(page),1);
  await save.focus();await page.keyboard.press('Enter');
  assert.equal(await count(page),0);
  assert.equal(await activeId(page),'job-results');
}));

test('Pathways, keyboard filters, removable chips and freshness rules',{timeout:30000},()=>withPage(async page=>{
  assert.equal(await count(page),4);
  assert.equal(await page.getByRole('heading',{name:/Expired test role|Closed test role/}).count(),0);
  const stale=page.locator('#job-test-stale');
  assert.equal(await stale.getByRole('link',{name:/^Check posting for Stale test role/}).count(),1);
  assert.equal(await stale.getByText('Availability needs rechecking',{exact:true}).count(),0);
  await page.locator('[data-path="college"]').focus();await page.keyboard.press('Enter');
  assert.equal(await count(page),1);
  await page.waitForFunction(()=>document.getElementById('result-announcer').textContent.includes('College opportunities'));
  await page.locator('#active-filters [data-chip="path"]').focus();await page.keyboard.press('Enter');
  assert.equal(await count(page),4);
  await page.locator('#query').fill('no matching role');
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===0);
  assert.equal(await count(page),0);
  await page.getByRole('button',{name:'Browse all jobs',exact:true}).last().click();
  assert.equal(await count(page),4);
  assert.equal(await activeId(page),'job-results');
}));

test('320px reflow, mobile navigation, forced colors and text spacing',{timeout:30000},()=>withPage(async page=>{
  await page.setViewportSize({width:320,height:800});
  const noOverflow=()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
  assert.ok(await noOverflow(),'320px viewport horizontal overflow');
  const nav=page.locator('.nav-toggle');await nav.focus();await page.keyboard.press('Enter');
  assert.equal(await nav.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Tab');await page.keyboard.press('Escape');
  assert.equal(await nav.getAttribute('aria-expanded'),'false');
  assert.ok(await nav.evaluate(el=>el===document.activeElement));
  await page.locator('#advanced summary').click();
  await page.locator('.job-details summary').first().click();
  assert.ok(await noOverflow(),'Expanded controls horizontal overflow');
  // Load the test-only same-origin stylesheet without weakening production CSP.
  await page.addStyleTag({url:origin+'/test-text-spacing.css'});
  assert.ok(await page.locator('p').first().evaluate(e=>parseFloat(getComputedStyle(e).letterSpacing)>0),'Text-spacing override applied');
  assert.ok(await noOverflow(),'Adjusted text spacing horizontal overflow');
  await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
  await page.locator('#query').focus();
  assert.notEqual(await page.locator('#query').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
},{viewport:{width:320,height:800}}));

test('Accessible clipboard fallback returns focus',{timeout:30000},()=>withPage(async page=>{
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Test clipboard unavailable'))}});
  });
  const button=page.locator('.share-job').first();
  await button.click();
  await page.locator('#copy-value').waitFor({state:'visible'});
  assert.equal(await activeId(page),'copy-value');
  assert.match(await page.locator('#copy-value').inputValue(),/careers\.html\?job=/);
  await page.locator('#close-copy').click();
  assert.ok(await button.evaluate(el=>el===document.activeElement));
}));

test('Shared filtered URL restores the selected pathway',{timeout:30000},()=>withPage(async page=>{
  await page.locator('[data-path="college"]').click();
  assert.match(page.url(),/path=college/);
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===1);
  assert.equal(await page.locator('[data-path="college"]').getAttribute('aria-pressed'),'true');
}));

test('Individual shared link survives a corrected title and saved jobs persist locally',{timeout:30000},()=>withPage(async page=>{
  const save=page.getByRole('button',{name:/^Save job: Test support technician/});
  await save.click();
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===4);
  assert.equal(await save.getAttribute('aria-pressed'),'true');
  const changed={...fixture,jobs:fixture.jobs.map(j=>j.id==='job-test-support'?{...j,title:'Corrected support technician'}:j)};
  await page.route('**/careers/jobs.json',route=>route.fulfill({json:changed}));
  await page.goto(origin+'/careers.html?job=job-test-support');
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===1);
  assert.equal(await page.locator('.career-card').getAttribute('id'),'job-test-support');
  assert.equal(await page.getByRole('heading',{name:'Corrected support technician'}).count(),1);
  assert.equal(await page.locator('.save-job').getAttribute('aria-pressed'),'true');
  await page.locator('#delete-saved').click();
  await page.locator('#cancel-delete').click();
  assert.equal(await page.locator('.save-job').getAttribute('aria-pressed'),'true');
  await page.locator('#delete-saved').click();
  await page.locator('#confirm-delete').click();
  assert.equal(await page.locator('.save-job').getAttribute('aria-pressed'),'false');
  assert.equal(await page.evaluate(()=>localStorage.getItem('gll-careers-saved-v1')),null);
}));

test('Bad data is isolated; valid cards remain and unsafe links do not render',{timeout:30000},()=>withPage(async page=>{
  const changed={...fixture,jobs:[...fixture.jobs,{...base,id:'job-malformed',features:'Training provided',title:'Malformed role',url:'https://example.com/jobs/malformed'},{...base,id:'job-unsafe',title:'Unsafe role',url:'https://unapproved.invalid/job/123'},{...base,id:'job-duplicate',title:'Test support technician',url:'https://example.com/jobs/duplicate'}]};
  await page.route('**/careers/jobs.json',route=>route.fulfill({json:changed}));
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===4);
  assert.equal(await page.locator('#data-warning').isVisible(),true);
  assert.equal(await page.getByRole('heading',{name:/Malformed role|Unsafe role/}).count(),0);
}));

test('Initial network failure, retry and correct employer sorting',{timeout:30000},()=>withPage(async page=>{
  let fail=true;
  await page.route('**/careers/jobs.json',route=>fail?route.abort():route.fulfill({json:{...fixture,jobs:fixture.jobs.map(j=>j.id==='job-test-intern'?{...j,employer:'Alpha Example'}:j),approvedHosts:{...fixture.approvedHosts,'Alpha Example':['example.com']}}}));
  await page.reload();
  await page.getByRole('button',{name:'Try again',exact:true}).waitFor();
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===4);
  await page.locator('#sort').selectOption('employer');
  assert.equal(await page.locator('.career-card').first().getAttribute('id'),'job-test-intern');
}));

test('Corrupted storage and focused digest survive normal refresh',{timeout:30000},()=>withPage(async page=>{
  await page.evaluate(()=>localStorage.setItem('gll-careers-saved-v1','not json'));
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===4);
  assert.equal(await page.locator('#saved-count').textContent(),'0');
  await page.locator('#weekly-digest summary').click();
  await page.locator('#digest').focus();
  await page.locator('#digest').evaluate(e=>e.setSelectionRange(0,12));
  await page.clock.install({time:new Date(date+'T17:00:00Z')});
  await page.clock.fastForward(30000);
  assert.equal(await activeId(page),'digest');
  assert.equal(await page.locator('#digest').evaluate(e=>e.selectionEnd),12);
}));

test('Installed shell loads offline without presenting stale jobs and reconnects',{timeout:45000},()=>withPage(async page=>{
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const context=page.context();
  try {
    await context.setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Try again',exact:true}).waitFor();
    assert.equal(await count(page),0);
    assert.equal(await page.evaluate(async()=>{for(const key of await caches.keys()){const cache=await caches.open(key);if((await cache.keys()).some(r=>new URL(r.url).pathname.endsWith('/careers/jobs.json')))return true}return false}),false);
  }finally{await context.setOffline(false)}
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===4);
},{serviceWorkers:'allow'}));

test('Large result set paginates, search resets page and cards are reused',{timeout:30000},()=>withPage(async page=>{
  const rows=Array.from({length:85},(_,i)=>({...base,id:'job-large-'+i,title:'Large fixture '+String(i).padStart(3,'0'),url:'https://example.com/jobs/large-'+i}));
  await page.route('**/careers/jobs.json',route=>route.fulfill({json:{...fixture,jobs:rows}}));
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===40);
  assert.match(await page.locator('#page-status').textContent(),/Page 1 of 3/);
  await page.locator('#next-page').click();
  assert.match(await page.locator('#page-status').textContent(),/Page 2 of 3/);
  assert.equal(await activeId(page),'job-results');
  await page.locator('#next-page').click();
  assert.equal(await count(page),5);
  await page.locator('#query').fill('Large fixture 000');
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===1);
  assert.equal(await page.locator('#pagination').isVisible(),false);
  const card=page.locator('.career-card');
  await card.evaluate(el=>el.dataset.retained='yes');
  await card.locator('.save-job').click();
  assert.equal(await card.getAttribute('data-retained'),'yes');
  assert.equal(await card.locator('.save-job').getAttribute('aria-pressed'),'true');
}));

test('Unchanged data refresh preserves the original card and open details',{timeout:30000},()=>withPage(async page=>{
  const card=page.locator('.career-card').first();
  await card.locator('.job-details summary').click();
  await card.evaluate(el=>el.dataset.retained='yes');
  await page.clock.install({time:new Date(date+'T17:00:00Z')});
  await page.clock.fastForward(300000);
  await page.waitForFunction(()=>document.querySelector('.career-card')?.dataset.retained==='yes');
  assert.equal(await card.locator('.job-details').getAttribute('open'),'');
}));

test('Career qualifications are visible before expanding details',{timeout:30000},()=>withPage(async page=>{
  const card=page.locator('#job-test-support');
  assert.equal(await card.locator('.job-details').getAttribute('open'),null);
  assert.ok(await card.locator('.job-qualifications').isVisible());
  assert.match(await card.locator('.job-qualifications').textContent(),/High school diploma/);
  assert.match(await card.locator('.job-qualifications').textContent(),/Training provided/);
}));

test('Career toolkit and pathway explorer offer accessible preparation and relevant filters',{timeout:30000},()=>withPage(async page=>{
  const toolkit=page.locator('.career-toolkit');
  await toolkit.locator('summary').filter({hasText:'Prepare your résumé'}).click();
  assert.equal(await toolkit.getByRole('link',{name:/Download a résumé starter/}).getAttribute('download'),'');
  const explorer=page.locator('.career-explorer');
  await explorer.locator('summary').filter({hasText:/^Programming$/}).click();
  assert.ok(await explorer.locator('details[open]').getByText('Portfolio project',{exact:true}).isVisible());
  await explorer.getByRole('link',{name:'Explore Programming jobs'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===1);
  assert.equal(await page.locator('#category').inputValue(),'Programming');
  assert.equal(await page.locator('.career-card').getAttribute('id'),'job-test-intern');
}));


test('Apprenticeship resources are separate from live vacancies',{timeout:30000},()=>withPage(async page=>{
  const resources=page.getByRole('region',{name:'Apprenticeships & Training Pathways'});
  assert.ok(await resources.isVisible());
  assert.match(await resources.textContent(),/Training resources, not verified job openings/);
  for(const name of ['Explore GST Michigan Works! apprenticeship services','Explore MCC employer-driven apprenticeships','Explore Michigan apprenticeship resources','Search the official apprenticeship job finder']){
    assert.ok(await resources.getByRole('link',{name,exact:true}).isVisible());
  }
  const telecom=resources.locator('#flint-telecommunications-apprenticeship');
  assert.ok(await telecom.getByRole('heading',{name:'Flint/Saginaw Telecommunications Apprenticeship'}).isVisible());
  assert.equal(await telecom.locator('time').getAttribute('datetime'),'2027-01-31');
  assert.match(await telecom.textContent(),/\$25, nonrefundable/);
  assert.ok(await telecom.getByRole('link',{name:'Check eligibility and application requirements'}).isVisible());
  assert.ok(await telecom.getByRole('link',{name:'View the 2027 application window'}).isVisible());
  assert.match(await resources.textContent(),/first work for a participating employer/);
  assert.equal(await resources.locator('.career-card').count(),0);
  assert.equal(await count(page),4);
  await page.getByRole('link',{name:'Apprenticeships',exact:true}).click();
  assert.match(page.url(),/#apprenticeship-pathways$/);
  for(const link of await resources.getByRole('link').all())assert.match(await link.getAttribute('href'),/^https:\/\//);
}));


test('Mobile Careers navigation separates section links from actions',{timeout:30000},()=>withPage(async page=>{
  const nav=page.getByRole('navigation',{name:'On this page'});
  assert.deepEqual(await nav.getByRole('link').allTextContents(),['Explore jobs','Apprenticeships','Career prep']);
  assert.equal(await nav.getByRole('button').count(),0);
  assert.ok(await page.locator('.careers-install-actions').getByRole('button',{name:'How to install'}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await nav.getByRole('link',{name:'Explore jobs'}).click();
  assert.match(page.url(),/#browse-heading$/);
  await page.getByRole('link',{name:'Weekly digest',exact:true}).click();
  assert.match(page.url(),/#weekly-digest$/);
  assert.equal(await count(page),4);
},{viewport:{width:375,height:812}}));

test('Careers install controls are discoverable and optional',{timeout:30000},()=>withPage(async page=>{
  const help=page.getByRole('button',{name:'How to install'});
  const install=page.getByRole('button',{name:'Install app'});
  assert.ok(await page.locator('.careers-install-actions').getByRole('button',{name:'How to install'}).isVisible());
  assert.equal(await install.count(),0);
  assert.ok(await page.locator('#install-note').isHidden());
  await help.focus();
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#install-note').innerText(),/Share → Add to Home Screen/);
  assert.equal(await help.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#install-note').isHidden());
  await page.evaluate(()=>{
    window.installPromptCount=0;
    const event=new Event('beforeinstallprompt',{cancelable:true});
    event.prompt=async()=>{window.installPromptCount++};
    window.dispatchEvent(event);
  });
  assert.ok(await install.isVisible());
  assert.equal(await help.count(),0);
  await install.click();
  assert.equal(await page.evaluate(()=>window.installPromptCount),1);
  assert.ok(await help.isVisible());
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
  assert.equal(await help.count(),0);
  assert.equal(await install.count(),0);
  assert.equal(await count(page),4);
},{viewport:{width:375,height:812}}));

test('Community job lead guidance does not collect or publish submissions',{timeout:30000},()=>withPage(async page=>{
  const region=page.getByRole('region',{name:'Help us find local technology jobs'});
  assert.ok(await region.isVisible());
  assert.match(await region.textContent(),/Public job posting URL/);
  assert.match(await region.textContent(),/independently check the vacancy/);
  assert.match(await region.textContent(),/does not send or store referrals/);
  assert.equal(await region.locator('form,input,textarea,button').count(),0);
  assert.equal(await count(page),4);
  await page.getByRole('link',{name:'Share a job lead',exact:true}).click();
  assert.match(page.url(),/#share-a-job-lead$/);
}));

test('Sunday staging feed, navigation, links and category filters',{timeout:60000},async()=>{
 const board=JSON.parse(await readFile(new URL('../skills/genesee-careers-maintenance/test-20261213/jobs.json',import.meta.url),'utf8'));
 const ctx=await browser.newContext({serviceWorkers:'block'});
 try {
  const page=await ctx.newPage();
  await page.clock.setFixedTime(new Date(board.updatedAt));
  await page.route('**/careers/jobs.json',route=>route.fulfill({json:board}));
  await page.goto(origin+'/careers.html');
  const cards=page.locator('article.career-card');
  await cards.first().waitFor();
  const found=new Map();
  assert.equal(board.jobs.length,62);
  for(const count of [40,22]){
   assert.equal(await cards.count(),count);
   for(const [id,href,label] of await cards.evaluateAll(nodes=>nodes.map(n=>{
    const a=n.querySelector('a[data-focus=apply]');
    return [n.id,a.getAttribute('href'),a.textContent];
   }))){
    assert(!found.has(id));
    found.set(id,[href,label]);
   }
   if(count===40)await page.locator('#next-page').click();
  }
  assert.equal(found.size,board.jobs.length);
  for(const j of board.jobs)assert.deepEqual(found.get(j.id),[j.url,j.verificationStatus==='recheck_pending'?'Check posting':'View & apply']);
  for(const category of ['Web Development','Digital Marketing','IT support','AI & automation']){
   await page.selectOption('#category',{label:category});
   assert.equal(await cards.count(),board.jobs.filter(j=>j.category===category).length);
  }
  await page.click('#clear');
  assert.equal(await cards.count(),40);
 } finally {await ctx.close()}
});
