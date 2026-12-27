const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const C=require('../assets/dashboard/dashboard-content.js');
const base=process.env.DASHBOARD_TEST_URL||'http://127.0.0.1:8765';
const wait=30000;
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const context=await browser.newContext({viewport:{width:1280,height:850},acceptDownloads:true});
 await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/Classroom_Dashboard.html?date=2026-12-11');
 await page.getByText('Cumulative Data Review',{exact:true}).waitFor({timeout:wait});
 await page.getByText(/Lesson content ready \(JSON\).*Classroom unavailable.*Calendar saved copy/).waitFor({timeout:wait});
 assert.match(await page.locator('#date-label').textContent(),/December 11, 2026/);
 assert.equal(await page.locator('#teacher-dashboard-link').getAttribute('href'),'teacher-dashboard.html?date=2026-12-11');
 await page.getByRole('tab',{name:'Focus'}).click();
 await page.getByText('Field Trip', {exact:false}).first().waitFor({timeout:wait});
 await page.locator('#date-next').click();await page.getByText(/No class scheduled for Saturday, December 12/).waitFor({timeout:wait});assert.ok(page.url().includes('date=2026-12-12'));
 assert.equal(errors.length,0,errors.join('\n'));
 await page.goto(base+'/teacher-dashboard.html?date=2026-12-11');
 await page.getByRole('heading',{name:'Friday, December 11, 2026'}).waitFor({timeout:wait});
 await page.locator('#field-focusplans_shared_task').fill('Synthetic local draft');
 await page.reload();await page.locator('#field-focusplans_shared_task').waitFor({timeout:wait});
 assert.equal(await page.locator('#field-focusplans_shared_task').inputValue(),'Synthetic local draft');
 await page.locator('#csv-input').setInputFiles({name:'lessons.csv',mimeType:'text/csv',buffer:Buffer.from('date,learningtargets_shared\n2026-12-11,Imported target')});
 await page.getByRole('button',{name:'Apply import to drafts'}).click();
 assert.equal(await page.locator('#field-learningtargets_shared').inputValue(),'Imported target');
 const dp=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON for publishing'}).click();const download=await dp;
 const result=JSON.parse(fs.readFileSync(await download.path(),'utf8'));C.validate(result);assert.equal(result.days['2026-12-11'].focusPlans.shared.task,'Synthetic local draft');
 assert.equal(result.days['2026-12-11'].learningTargets.shared,'Imported target');assert.equal(await page.locator('#student-link').getAttribute('href'),'Classroom_Dashboard.html?date=2026-12-11');
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('#lesson-date').fill('2026-12-14');await page.getByRole('heading',{name:'Monday, December 14, 2026'}).waitFor({timeout:wait});assert.ok(page.url().includes('date=2026-12-14'));
 assert.equal(errors.length,0,errors.join('\n'));
 await page.goto(base+'/Classroom_Dashboard.html?date=2026-12-11');await page.getByText('Cumulative Data Review',{exact:true}).waitFor({timeout:wait});assert.equal(await page.getByText('Synthetic local draft',{exact:true}).count(),0);
 console.log('PASS: Google-offline lesson, date URLs, teacher draft persistence, CSV import, JSON export, mobile layout and unpublished draft isolation');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
