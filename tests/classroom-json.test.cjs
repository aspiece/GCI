const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../assets/dashboard/dashboard-content.js'),GCI=require('../assets/dashboard/dashboard-student.js'),bundle=require('./fixtures/classroom-content.json');
test('all migrated dates validate and can load without Google',()=>{
 C.validate(bundle); assert.ok(Object.keys(bundle.days).length>=209);
 assert.ok(Object.values(bundle.days).some(d=>d.instructionalDay));
 for(const date of Object.keys(bundle.days)){const p=GCI.validate(C.payload(bundle,date,'2026-12-26'));assert.equal(p.date,date);assert.equal(p.courses.length,5);assert.ok(p.courses.every(c=>c.assignments.length===0&&c.status==='loading'));}
});
test('preserves December 11 question, date navigation and schedule',()=>{
 const p=C.payload(bundle,'2026-12-11','2026-12-26');assert.equal(p.qotd.title,'Synthetic data review');assert.equal(p.todayInstructionalDay,false);assert.equal(p.instructionalDay,true);
 assert.deepEqual(p.phases.map(x=>x.minutes),[15,40,10,30,10]);assert.equal(GCI.scheduled(new Date('2026-12-26T12:00:00Z'),p),null);
 assert.equal(C.payload(bundle,'2026-12-26','2026-12-26').instructionalDay,false);
});
test('future missing data remains empty and unknown dates are not fabricated',()=>{
 const p=C.payload(bundle,'2027-07-01','2026-12-26');assert.equal(p.instructionalDay,false);assert.equal(p.starter,null);assert.equal(p.qotd,null);
});
test('rejects private fields, future solutions and malformed dates',()=>{
 const b=structuredClone(bundle);b.days['2026-12-11'].roster=['example'];assert.throws(()=>C.validate(b));
 const future=structuredClone(bundle);const later=new Date(Date.parse(bundle.updatedAt+'T12:00:00Z')+86400000*30).toISOString().slice(0,10);future.days[later]={...structuredClone(bundle.days['2026-12-11'])};assert.throws(()=>C.validate(future),/Future answer/);
 assert.throws(()=>C.payload(bundle,'2026-02-30','2026-12-26'));
});
test('school calendar independently detects GCI closure but not feeder closure or half day',()=>{
 const csv='Date,Event,School,School Year\r\n2026-12-11,"No School, holiday","GCI",2026-27\r\n2026-12-11,No School,Example District,2026-27\r\n2026-12-14,Half Day,GCI,2026-27\r\n2026-12-15,No School,Example District,2026-27';
 const rows=C.parseCalendar(csv);assert.equal(rows.length,4);
 const closed=C.schoolCalendar(rows,'2026-12-11','2026-12-11','snapshot');assert.equal(closed.closed,true);assert.equal(closed.todayClosed,true);assert.equal(C.payload(bundle,'2026-12-11','2026-12-11',closed).instructionalDay,false);
 assert.equal(C.schoolCalendar(rows,'2026-12-14','2026-12-15','ready').closed,false);assert.equal(C.schoolCalendar(rows,'2026-12-14','2026-12-15','ready').todayClosed,false);
 assert.throws(()=>C.parseCalendar('Error,Forbidden'));
});
test('existing school calendar snapshot is parseable',()=>{
 const rows=C.parseCalendar(fs.readFileSync(require.resolve('../data/school-calendar.csv'),'utf8'));assert.ok(rows.length>100);assert.equal(C.schoolCalendar(rows,'2026-12-28','2026-12-28','snapshot').closed,true);
});

const Student=require('../assets/dashboard/dashboard-student.js');
test('assignment courses stay visible outside class and can expand in class',()=>{assert.deepEqual(Student.visibleCourseNames(undefined),Student.courses);assert.deepEqual(Student.visibleCourseNames('1st Session'),['1st Session','Career Essentials']);assert.deepEqual(Student.visibleCourseNames('1st Session',true),Student.courses);assert.deepEqual(Student.visibleCourseNames('3rd Session',false,true),Student.courses);});
test('assignment window follows viewed lesson date and excludes outside dates',()=>{const items=[{title:'Previous',dueDate:'2026-12-10'},{title:'Today',dueDate:'2026-12-11'},{title:'Upcoming',dueDate:'2026-12-24'},{title:'Outside',dueDate:'2026-12-25'},{title:'Undated'}];assert.deepEqual(Student.dueWindow(items,'2026-12-11').map(a=>a.title),['Today','Upcoming']);});

test('browse published lessons skips holidays and blank days and finds real neighbors',()=>{const entries=C.publishedLessons(bundle);assert.ok(entries.length>100);const gap=C.lessonNeighbors(entries,'2026-12-26');assert.equal(gap.previous.date,'2026-12-18');assert.equal(gap.next.date,'2027-01-04');assert.equal(entries.some(x=>x.date==='2026-12-28'),false);assert.equal(entries.some(x=>x.date==='2026-12-18'),true);});
