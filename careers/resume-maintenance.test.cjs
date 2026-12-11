'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {plan}=require('./resume-maintenance.cjs');
// Fixed synthetic fixture; independent of future live board changes.
const board={
  "schemaVersion": 2,
  "updated": "2026-12-08",
  "updatedAt": "2026-12-08T15:00:00Z",
  "approvedHosts": {
    "Fixture Employer": [
      "careers.example.com"
    ]
  },
  "jobs": [
    {
      "id": "job-test-resume-1",
      "title": "Fixture Technician 1",
      "employer": "Fixture Employer",
      "location": "Burton, MI",
      "area": "Genesee County",
      "category": "IT support",
      "type": "Full-time",
      "level": "Entry level – Skills required",
      "pay": "$10/hour base plus commissions (performance dependent)",
      "description": "Synthetic fixture",
      "url": "https://careers.example.com/job/1",
      "source": "Employer posting",
      "checked": "2026-12-08",
      "added": "2026-12-08",
      "experience": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
      "education": "Not specified in posting.",
      "certifications": [],
      "status": "active",
      "verificationStatus": "verified",
      "applicationMethod": "Employer application portal",
      "applicationVerified": "2026-12-08",
      "applicationEvidence": "official_apply_visible",
      "lastAttemptedDate": "2026-12-08",
      "verificationNote": "Synthetic regression fixture",
      "eligibility": [],
      "features": [
        "Paid training",
        "Training provided",
        "Travel required",
        "Minimum age specified",
        "Driver's license required"
      ],
      "details": "Test data only",
      "qualifications": {
        "requiredYears": null,
        "preferredYears": null,
        "experienceText": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
        "educationText": "Not specified in posting.",
        "needsReview": false,
        "reviewBasis": "Synthetic regression fixture",
        "equivalentAccepted": null
      }
    },
    {
      "id": "job-test-resume-2",
      "title": "Fixture Technician 2",
      "employer": "Fixture Employer",
      "location": "Burton, MI",
      "area": "Genesee County",
      "category": "IT support",
      "type": "Full-time",
      "level": "Entry level – Skills required",
      "pay": "$10/hour base plus commissions (performance dependent)",
      "description": "Synthetic fixture",
      "url": "https://careers.example.com/job/2",
      "source": "Employer posting",
      "checked": "2026-12-08",
      "added": "2026-12-08",
      "experience": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
      "education": "Not specified in posting.",
      "certifications": [],
      "status": "active",
      "verificationStatus": "verified",
      "applicationMethod": "Employer application portal",
      "applicationVerified": "2026-12-08",
      "applicationEvidence": "official_apply_visible",
      "lastAttemptedDate": "2026-12-08",
      "verificationNote": "Synthetic regression fixture",
      "eligibility": [],
      "features": [
        "Paid training",
        "Training provided",
        "Travel required",
        "Minimum age specified",
        "Driver's license required"
      ],
      "details": "Test data only",
      "qualifications": {
        "requiredYears": null,
        "preferredYears": null,
        "experienceText": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
        "educationText": "Not specified in posting.",
        "needsReview": false,
        "reviewBasis": "Synthetic regression fixture",
        "equivalentAccepted": null
      }
    },
    {
      "id": "job-test-resume-3",
      "title": "Fixture Technician 3",
      "employer": "Fixture Employer",
      "location": "Burton, MI",
      "area": "Genesee County",
      "category": "IT support",
      "type": "Full-time",
      "level": "Entry level – Skills required",
      "pay": "$10/hour base plus commissions (performance dependent)",
      "description": "Synthetic fixture",
      "url": "https://careers.example.com/job/3",
      "source": "Employer posting",
      "checked": "2026-12-08",
      "added": "2026-12-08",
      "experience": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
      "education": "Not specified in posting.",
      "certifications": [],
      "status": "active",
      "verificationStatus": "verified",
      "applicationMethod": "Employer application portal",
      "applicationVerified": "2026-12-08",
      "applicationEvidence": "official_apply_visible",
      "lastAttemptedDate": "2026-12-08",
      "verificationNote": "Synthetic regression fixture",
      "eligibility": [],
      "features": [
        "Paid training",
        "Training provided",
        "Travel required",
        "Minimum age specified",
        "Driver's license required"
      ],
      "details": "Test data only",
      "qualifications": {
        "requiredYears": null,
        "preferredYears": null,
        "experienceText": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
        "educationText": "Not specified in posting.",
        "needsReview": false,
        "reviewBasis": "Synthetic regression fixture",
        "equivalentAccepted": null
      }
    },
    {
      "id": "job-test-resume-4",
      "title": "Fixture Technician 4",
      "employer": "Fixture Employer",
      "location": "Burton, MI",
      "area": "Genesee County",
      "category": "IT support",
      "type": "Full-time",
      "level": "Entry level – Skills required",
      "pay": "$10/hour base plus commissions (performance dependent)",
      "description": "Synthetic fixture",
      "url": "https://careers.example.com/job/4",
      "source": "Employer posting",
      "checked": "2026-12-08",
      "added": "2026-12-08",
      "experience": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
      "education": "Not specified in posting.",
      "certifications": [],
      "status": "active",
      "verificationStatus": "verified",
      "applicationMethod": "Employer application portal",
      "applicationVerified": "2026-12-08",
      "applicationEvidence": "official_apply_visible",
      "lastAttemptedDate": "2026-12-08",
      "verificationNote": "Synthetic regression fixture",
      "eligibility": [],
      "features": [
        "Paid training",
        "Training provided",
        "Travel required",
        "Minimum age specified",
        "Driver's license required"
      ],
      "details": "Test data only",
      "qualifications": {
        "requiredYears": null,
        "preferredYears": null,
        "experienceText": "Working knowledge of mobile devices, hardware and operating systems required. Electronics repair, troubleshooting, customer service or retail experience preferred; no minimum years stated.",
        "educationText": "Not specified in posting.",
        "needsReview": false,
        "reviewBasis": "Synthetic regression fixture",
        "equivalentAccepted": null
      }
    }
  ]
};
const now=new Date('2026-12-11T16:20:00Z'),date='2026-12-11';
const sample=structuredClone(board);
const [verified,pending,conflicting,diagnostic]=sample.jobs;
verified.checked=date;verified.applicationVerified=date;verified.lastAttemptedDate=date;verified.verificationStatus='verified';verified.applicationEvidence='official_apply_visible';
pending.verificationStatus='recheck_pending';pending.lastAttemptedDate=date;
const observedAt='2026-12-11T15:00:00Z';
const journal={date,maintenance:{outcomes:{
 [verified.id]:{outcome:'reverified',url:verified.url,observedAt},
 [pending.id]:{outcome:'recheck_pending',url:pending.url,observedAt,previousChecked:pending.checked,previousApplicationVerified:pending.applicationVerified},
 [conflicting.id]:{outcome:'reverified',url:'https://example.invalid/',observedAt},
 [diagnostic.id]:{outcome:'diagnostic_review_pending',url:diagnostic.url,observedAt}
}},publication:{},discovery:{attemptedSources:['example']}};
test('resume skips only an exact current-day committed renewal; every unresolved row remains queued',()=>{
 const p=plan(sample,journal,now);
 assert.equal(p.stored,sample.jobs.length);assert.equal(p.reconciledToday,1);
 assert(!p.vacancyQueue.includes(verified.id));
 for(const j of [pending,conflicting,diagnostic])assert(p.vacancyQueue.includes(j.id));
 assert(p.reconcileBeforePublication.includes(conflicting.id));
 assert(!p.reconcileBeforePublication.includes(diagnostic.id));
 assert.equal(p.vacancyQueue.length,sample.jobs.length-1);
});
test('next Detroit day does not reuse yesterday’s completed or unresolved states',()=>{
 const p=plan(sample,journal,new Date('2026-12-12T05:00:01Z'));
 assert.equal(p.reconciledToday,0);assert.equal(p.vacancyQueue.length,sample.jobs.length);
 assert.equal(p.reconcileBeforePublication.length,0);assert.equal(p.discoverySourcesAlreadyAttempted.length,0);
});
test('missing, future or previous-day observation cannot skip a live vacancy',()=>{
 for(const observedAt of [undefined,'2026-12-11T18:00:00Z','2026-12-10T23:59:00Z']){
  const j=structuredClone(journal);j.maintenance.outcomes[verified.id].observedAt=observedAt;
  assert(plan(sample,j,now).vacancyQueue.includes(verified.id));
 }
});
test('conflicting intended changes are flagged without excluding stored vacancies',()=>{
 const j=structuredClone(journal);j.publication.intendedChanges=[{id:verified.id,proposedRecord:{...verified,title:'uncommitted'}}];
 const p=plan(sample,j,now);assert(p.vacancyQueue.includes(verified.id));assert(p.reconcileBeforePublication.includes(verified.id));
});
