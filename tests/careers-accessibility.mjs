// Optional browser regression suite. See ACCESSIBILITY.md for installation.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const date='2026-11-28';
const base={employer:'Example Employer',location:'Flint, MI',area:'Genesee County',category:'IT support',type:'Full-time',level:'Entry level',pay:'$20/hour',description:'Help users troubleshoot computers and networking equipment.',source:'Employer posting',checked:date,added:date,experience:'Training provided.',education:'High school diploma.',certifications:[],status:'active',applicationMethod:'Employer application portal',applicationVerified:date,verificationStatus:'verified',eligibility:['High school graduates'],features:['Training provided']};
// Synthetic test data is served only by this local server, never written to the live board.
const fixture={updated:date,updatedAt:date+'T17:00:00Z',jobs:[
  {...base,title:'Test support technician',url:'https://example.com/jobs/support'},
  {...base,title:'Test software internship',url:'https://example.com/jobs/intern',category:'Programming',type:'Internship',level:'Student',education:'College enrollment required.',eligibility:['College students'],features:[]},
  {...base,title:'Test network technician',url:'https://example.com/jobs/network',category:'Networking',level:'Experienced',experience:'Three years required.',eligibility:['Experienced professionals'],verificationStatus:'recheck_pending'},
  {...base,title:'Expired test role',url:'https://example.com/jobs/expired',deadline:'2026-11-27'},
  {...base,title:'Stale test role',url:'https://example.com/jobs/stale',checked:'2026-11-20'},
  {...base,title:'Closed test role',url:'https://example.com/jobs/closed',status:'closed'}
]};
const allowed=new Map([['/careers.html',['careers.html','text/html']],['/styles.css',['styles.css','text/css']],['/careers/manifest.webmanifest',['careers/manifest.webmanifest','application/manifest+json']],['/careers/career-icon.svg',['careers/career-icon.svg','image/svg+xml']],['/favicon.svg',['favicon.svg','image/svg+xml']]]);
let server,browser,origin;
before(async()=>{
  server=createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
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
    await page.waitForFunction(()=>document.querySelectorAll('.career-card').length===3);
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
  assert.equal(await count(page),3);
  assert.equal(await page.getByRole('heading',{name:/Expired test role|Stale test role|Closed test role/}).count(),0);
  await page.locator('[data-path="college"]').focus();await page.keyboard.press('Enter');
  assert.equal(await count(page),1);
  await page.waitForFunction(()=>document.getElementById('result-announcer').textContent.includes('College opportunities'));
  await page.locator('#active-filters [data-chip="path"]').focus();await page.keyboard.press('Enter');
  assert.equal(await count(page),3);
  await page.locator('#query').fill('no matching role');
  assert.equal(await count(page),0);
  await page.getByRole('button',{name:'Browse all jobs',exact:true}).last().click();
  assert.equal(await count(page),3);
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
  await page.addStyleTag({content:'* {line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}'});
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
