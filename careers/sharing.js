/* Public sharing URLs and weekly digest, no external tracking. */
(function(root){
'use strict';
const {jobId,localDate,needsAvailabilityCheck}=root.CareerValidation;
const {recentJob}=root.CareerSearch;
function shareUrl(j,location){const u=new URL(location.pathname,location.origin);u.searchParams.set('job',jobId(j));return u.href}
function makeDigest(active,now,location){const items=active.filter(j=>recentJob(j,7,now)&&!needsAvailabilityCheck(j,now));return ['Genesee Learning Lab | Weekly technology job digest','As of '+localDate(now),'',...(!items.length?['No new current listings in the last seven days.']:items.flatMap(j=>[j.title+' — '+j.employer+' ('+j.location+')',(j.pay||'Pay not disclosed')+(j.verificationStatus==='recheck_pending'?' · Recheck pending':j.verificationStatus==='platform_listed'?' · Platform apply option visible':''),shareUrl(j,location),''])),'Browse all current jobs: '+new URL(location.pathname,location.origin).href].join('\n')}
root.CareerSharing=Object.freeze({shareUrl,makeDigest});
})(globalThis);
