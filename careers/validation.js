/* Shared Careers record validation. Browser and Node use the same rules. */
(function(root){
'use strict';
const enums={area:['Genesee County','Nearby'],category:['IT support','Cybersecurity','Networking','Programming','Data science & analytics','AI & automation','Emerging technology'],type:['Full-time','Part-time','Internship','Apprenticeship','Student / work-study','Contract','Not specified'],level:['Student','Entry level','Early career','Experienced'],source:['Employer posting','Indeed','LinkedIn','ZipRecruiter','Government posting','College posting','Michigan Talent Connect','Registered apprenticeship posting'],applicationMethod:['Employer application portal','Indeed application','LinkedIn application','ZipRecruiter application','Government application portal','College application portal','Official application instructions','Michigan Talent Connect application'],verificationStatus:['verified','platform_listed','recheck_pending'],applicationEvidence:['official_apply_visible','official_instructions','platform_apply_visible','manual_confirmed','legacy_review_recorded','application_route_confirmed'],eligibility:['High school students','High school graduates','College students','College graduates','Experienced professionals','Equivalent experience accepted'],features:['Paid training','Training provided','Certification required','Certification preferred','Travel required','Minimum age specified',"Driver's license required",'Flexible schedule','Part-time schedule','Tuition assistance','Remote or hybrid']};
const textFields=['title','employer','location','pay','description','url','experience','education'];
const platformHosts={Indeed:'www.indeed.com',LinkedIn:'www.linkedin.com',ZipRecruiter:'www.ziprecruiter.com','Michigan Talent Connect':'jobs.mitalent.org'};
const platformMethods={Indeed:'Indeed application',LinkedIn:'LinkedIn application',ZipRecruiter:'ZipRecruiter application','Michigan Talent Connect':'Michigan Talent Connect application'};
const blocked=['to.indeed.com','snagajob.com','tallo.com','monster.com','bit.ly','tinyurl.com','t.co','goo.gl','localhost','example.net','example.org'];
const idPattern=/^job-[a-z0-9][a-z0-9-]{0,95}$/;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
function validDate(s){return typeof s==='string'&&datePattern.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
function exactDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&validDate(s.slice(0,10))&&Number.isFinite(Date.parse(s))}
function localDate(now=new Date()){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day}
function legacyId(j){let h=2166136261;for(const ch of [j.employer,j.title,j.location].map(v=>String(v||'').trim().toLowerCase()).join('|').split(''))h=Math.imul(h^ch.charCodeAt(0),16777619);return 'job-'+(h>>>0).toString(36)}
function jobId(j){return j.id||legacyId(j)}
function safeHost(h){return typeof h==='string'&&h===h.toLowerCase()&&h.length<=253&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)&&!h.split('.').some(x=>x.startsWith('xn--'))&&!blocked.some(x=>h===x||h.endsWith('.'+x))}
function registryValid(reg){return !!reg&&typeof reg==='object'&&!Array.isArray(reg)&&Object.entries(reg).every(([name,hosts])=>name.trim()&&Array.isArray(hosts)&&hosts.length>0&&hosts.every(safeHost)&&new Set(hosts).size===hosts.length)}
function safeUrl(j,reg){try{if(typeof j.url!=='string'||j.url.length>2048||/[\s\\]/.test(j.url)||!j.url.startsWith('https://'))return false;const u=new URL(j.url);const h=u.hostname;if(u.protocol!=='https:'||u.username||u.password||u.port||!safeHost(h)||u.hash)return false;
if(Object.hasOwn(platformHosts,j.source)){if(h!==platformHosts[j.source]||j.applicationMethod!==platformMethods[j.source])return false;if(j.source==='Indeed')return u.pathname==='/viewjob'&&/^[a-f0-9]{16}$/i.test(u.searchParams.get('jk')||'')&&[...u.searchParams.keys()].length===1;if(j.source==='LinkedIn')return /^\/jobs\/view\/(?:[a-z0-9-]*-)?\d+\/?$/i.test(u.pathname)&&!u.search;if(j.source==='ZipRecruiter')return /^\/(?:c\/[^/]+\/Job\/[^/]+|jobs\/[^/]+|job\/[^/]+)(?:\/|$)/i.test(u.pathname);if(j.source==='Michigan Talent Connect')return /\/job(?:s)?\/(?:view|details|[0-9])/i.test(u.pathname)}
if(Object.values(platformMethods).includes(j.applicationMethod))return false;if(Object.values(platformHosts).includes(h)||!Object.hasOwn(reg,j.employer)||!reg[j.employer].includes(h))return false;
return u.pathname!=='/'&&!/\/(?:careers|jobs|search|job-search|openings|positions)\/?$/i.test(u.pathname);
}catch(e){return false}}
function validateJob(j,reg,now=new Date()){const errs=[];if(!j||typeof j!=='object'||Array.isArray(j))return ['record is not an object'];
for(const k of textFields)if(typeof j[k]!=='string'||!j[k].trim()||j[k].length>12000)errs.push('invalid '+k);
if(!idPattern.test(j.id||''))errs.push('invalid permanent id');
for(const [k,values] of Object.entries(enums)){if(k==='eligibility'||k==='features'){if(!Array.isArray(j[k])||j[k].some(x=>!values.includes(x))||new Set(j[k]).size!==j[k].length)errs.push('invalid '+k)}else if(!values.includes(j[k]))errs.push('invalid '+k)}
if(!Array.isArray(j.certifications)||j.certifications.some(x=>typeof x!=='string'||!x.trim()||x.length>1000))errs.push('invalid certifications');
if(j.status!=='active')errs.push('status must be active');
const today=localDate(now);for(const k of ['checked','added','applicationVerified'])if(!validDate(j[k])||j[k]>today)errs.push('invalid '+k);
for(const k of ['lastAttemptedDate','manualAvailabilityConfirmed','manualApplicationConfirmed'])if(j[k]!=null&&(!validDate(j[k])||j[k]>today))errs.push('invalid '+k);
if(j.deadline!=null&&!validDate(j.deadline))errs.push('invalid deadline');
if(j.deadlineAt!=null&&!exactDate(j.deadlineAt))errs.push('invalid deadlineAt');
for(const k of ['details','verificationNote'])if(j[k]!=null&&(typeof j[k]!=='string'||j[k].length>12000))errs.push('invalid '+k);
if(j.verificationStatus==='platform_listed'&&(!['Indeed','LinkedIn'].includes(j.source)||j.applicationEvidence!=='platform_apply_visible'))errs.push('inconsistent platform evidence');
if(j.applicationEvidence==='platform_apply_visible'&&!['Indeed','LinkedIn'].includes(j.source))errs.push('inconsistent platform source');
if(j.applicationEvidence==='legacy_review_recorded'&&j.verificationStatus!=='recheck_pending')errs.push('legacy evidence requires pending status');
if(j.applicationMethod==='Official application instructions'&&j.applicationEvidence!=='official_instructions'&&j.applicationEvidence!=='manual_confirmed')errs.push('inconsistent instruction evidence');
if(j.applicationEvidence==='manual_confirmed'&&!j.manualApplicationConfirmed&&!j.verificationNote)errs.push('missing manual confirmation provenance');
if(!registryValid(reg)||!safeUrl(j,reg))errs.push('unapproved or malformed application URL');
return errs}
function vacancyKey(j){return [j.employer,j.title,j.location].map(s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ')).join('|')}
function validateBoard(data,now=new Date()){if(!data||data.schemaVersion!==2||!Array.isArray(data.jobs)||!validDate(data.updated)||data.updated>localDate(now)||!registryValid(data.approvedHosts)||!exactDate(data.updatedAt)||localDate(new Date(data.updatedAt))!==data.updated||Date.parse(data.updatedAt)>now.getTime())return{fatal:'Invalid job board metadata',jobs:[],errors:[]};const errors=[],jobs=[],seenIds=new Set(),seenUrls=new Set(),seenKeys=new Set();for(let i=0;i<data.jobs.length;i++){const j=data.jobs[i];const e=validateJob(j,data.approvedHosts,now);if(!e.length){const key=vacancyKey(j);if(seenIds.has(j.id))e.push('duplicate id');if(seenUrls.has(j.url))e.push('duplicate URL');if(seenKeys.has(key))e.push('duplicate vacancy');if(!e.length){seenIds.add(j.id);seenUrls.add(j.url);seenKeys.add(key);jobs.push(j)}}if(e.length)errors.push({index:i,id:typeof j?.id==='string'?j.id:null,errors:e})}return{fatal:null,jobs,errors}}
function daysAgo(s,now=new Date()){return validDate(s)?(Date.parse(localDate(now))-Date.parse(s))/86400000:Infinity}
function isCurrent(j,now=new Date()){const a=daysAgo(j.checked,now),b=daysAgo(j.applicationVerified,now);return j.status==='active'&&a>=0&&a<7&&b>=0&&b<7&&(!j.deadline||j.deadline>=localDate(now))&&(!j.deadlineAt||now.getTime()<Date.parse(j.deadlineAt))}
function deadlineOrder(j){if(j.deadlineAt)return Date.parse(j.deadlineAt);if(!validDate(j.deadline))return Infinity;const target=Date.parse(j.deadline+'T00:00:00Z')+86400000;let ms=target;for(let i=0;i<3;i++){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));const wall=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);ms+=target-wall}return ms}
root.CareerValidation=Object.freeze({enums,validDate,exactDate,localDate,daysAgo,legacyId,jobId,idPattern,safeHost,safeUrl,validateJob,validateBoard,isCurrent,deadlineOrder});
})(globalThis);
