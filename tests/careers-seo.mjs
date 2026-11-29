// Check static SEO metadata as crawlers and social preview services receive it.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const html=await read('careers.html');
const homepage=await read('index.html');
const robots=await read('robots.txt');
const sitemap=await read('sitemap.xml');
const url='https://geneseelearninglab.com/careers.html';
const image='https://geneseelearninglab.com/careers/careers-share.png';
function meta(attribute,key){return html.match(new RegExp('<meta '+attribute+'="'+key+'" content="([^"]*)"'))?.[1]}

test('Careers has descriptive local metadata and a single canonical URL',()=>{
  assert.match(html,/<title>[^<]*Technology Jobs[^<]*Genesee County[^<]*<\/title>/);
  assert.match(meta('name','description'),/graduating seniors and alumni/);
  assert.match(meta('name','robots'),/^index,follow/);
  assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[url]);
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1);
});

test('Social previews include a valid absolute PNG and accessible alternative text',async()=>{
  assert.equal(meta('property','og:url'),url);
  assert.equal(meta('property','og:type'),'website');
  assert.equal(meta('property','og:image'),image);
  assert.equal(meta('name','twitter:image'),image);
  assert.equal(meta('name','twitter:card'),'summary_large_image');
  assert.equal(meta('property','og:image:type'),'image/png');
  assert.equal(meta('property','og:image:width'),'1200');
  assert.equal(meta('property','og:image:height'),'630');
  assert.ok(meta('property','og:image:alt')?.includes('graduating seniors and alumni'));
  assert.equal(meta('name','twitter:image:alt'),meta('property','og:image:alt'));
  const png=await readFile(new URL('../careers/careers-share.png',import.meta.url));
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16),1200);
  assert.equal(png.readUInt32BE(20),630);
});

test('Structured data describes a collection page, never a multi-job JobPosting',()=>{
  const json=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(json['@type'],'CollectionPage');
  assert.equal(json.url,url);
  assert.equal(json.primaryImageOfPage.url,image);
  assert.ok(!JSON.stringify(json).includes('"JobPosting"'));
});

test('Robots allows public content, sitemap lists canonical public pages, no filter URLs',async()=>{
  assert.match(robots,/User-agent: \*\s+Allow: \//);
  assert.match(robots,/Sitemap: https:\/\/geneseelearninglab\.com\/sitemap\.xml/);
  assert.ok(!/^Disallow:\s*\/\s*$/m.test(robots));
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(urls).size,urls.length);
  assert.ok(urls.includes(url));
  for(const address of urls){
    const u=new URL(address);assert.equal(u.origin,'https://geneseelearninglab.com');
    assert.equal(u.search,'');assert.equal(u.hash,'');
    const file=await read(u.pathname==='/'?'index.html':u.pathname.slice(1));
    assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/i.test(file));
    const canonical=file.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1];
    if(canonical)assert.equal(canonical,address);
  }
});

test('Homepage features a descriptive crawlable Careers link and no job structured data is published',()=>{
  assert.match(homepage,/<section class="section" aria-labelledby="career-resource-heading">[\s\S]*?<a href="careers\.html" class="btn btn--primary">Explore local technology careers<\/a>/);
  assert.ok(!html.includes('google-analytics.com'));
});
