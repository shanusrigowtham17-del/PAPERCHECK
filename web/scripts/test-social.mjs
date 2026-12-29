import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {KnowledgeIndex,classify,gradeSocial,makeRubric,assessWriting,validateRecords} from '../public/social-engine.mjs';
const get=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url))),data=['history','geography','civics','chapters'].flatMap(s=>get('public/knowledge/'+s+'.json')),index=new KnowledgeIndex(data),router=get('public/knowledge/router.json'),writing=get('public/knowledge/writing.json');
test('separate indexes never cross subject boundaries',()=>{for(let s of ['history','geography','civics'])assert.ok(index.retrieve(s,'India government rivers ancient',12).every(r=>r.subject===s))});
test('runtime classifies an unseen history question and rejects unrelated input',()=>{assert.equal(classify('How did the Maurya empire develop?','Ashoka was a ruler.',router).subject,'history');assert.equal(classify('Solve the algebraic equation.','Calculate x.',router).subject,'other')});
test('dynamic authorized corpus changes results, no other index changes',()=>{let row={id:'extra-1',subject:'geography',title:'Glacial cirques',text:'A cirque is a bowl-shaped hollow formed by glacial erosion.',source:'Teacher notes',license:'Permission'};let i=new KnowledgeIndex(data.concat(validateRecords([row])));assert.equal(i.retrieve('geography','glacial cirque')[0].id,'extra-1');assert.equal(i.by.history.entries.length,index.by.history.entries.length);assert.throws(()=>validateRecords([{...row,subject:'science'}]))});
test('rubric source drafts derive from retrieved text',()=>{let drafts=makeRubric('What happened to Ashoka after Kalinga?',index,'history');assert.ok(drafts.length>0);assert.ok(drafts.every(x=>x.text&&x.source.startsWith('hi-')))});
test('grade respects mark bounds, preserves evidence and handles wrong date',()=>{let d={subject:'history',question:'When did India become independent?',criteria:[{text:'India became independent on 15 August 1947.',weight:2}],answer:'India became independent on 15 August 1947.'};let good=gradeSocial(d,index,router,writing),wrong=gradeSocial({...d,answer:'India became independent on 15 August 1957.'},index,router,writing);assert.equal(good.score,2);assert.equal(wrong.score,0);assert.equal(good.maximum,2);assert.ok(good.review);assert.ok(good.items[0].sources.every(s=>s.subject==='history'));assert.throws(()=>gradeSocial({...d,criteria:[{text:'x',weight:-1}]},index,router,writing))});
test('grammar independent by default; explicit weighting changes maximum',()=>{let d={subject:'civics',question:'What is federalism?',answer:'Federalism divides governmental powers between the Union and States.',criteria:[{text:'Federalism divides governmental powers between the Union and States.',weight:2}]},g=gradeSocial(d,index,router,writing),h=gradeSocial({...d,languageWeight:2},index,router,writing);assert.equal(g.maximum,2);assert.equal(h.maximum,4);assert.ok(h.languageMarks>=0&&h.languageMarks<=2);assert.ok(assessWriting('They are citizens.',writing).quality>assessWriting('they is citizens',writing).quality)});
test('reports synthetic evaluation with denominators',()=>{let v=get('public/social-metrics.json');assert.ok(v.scope.includes('synthetic'));assert.equal(v.rubric.n,v.rubric.rows.length);assert.equal(v.routing.n,12);assert.equal(v.retrieval.n,12)});
test('rejects action-target reversal and direction reversal; supports paraphrased conversion',()=>{let cases=[
['history','What did the national movement seek?','Nationalists opposed colonial government and sought self-government.','Nationalists supported colonial government and opposed self-government.',0],
['geography','What does longitude measure?','Longitude measures position east or west of the prime meridian.','Longitude measures position north or south of the equator.',0],
['geography','How does water enter the atmosphere?','Evaporation changes liquid water into water vapor.','Water evaporates and becomes vapor.',2]
];for(let [subject,question,ref,answer,score] of cases)assert.equal(gradeSocial({subject,question,answer,criteria:[{text:ref,weight:2}]},index,router,writing).score,score)});
test('challenge reports retain initial results and distinguish development retests',()=>{let a=get('public/social-holdout-metrics.json'),b=get('public/social-final-metrics.json'),i=get('public/social-initial-summary.json');for(let d of [a,b]){assert.ok(d.scope.includes('development retest'));assert.equal(d.routing.n,d.routing.rows.length);assert.equal(d.rubric.n,d.rubric.rows.length);assert.equal(d.rubric.matches,d.rubric.rows.filter(x=>x.exact).length)}assert.equal(i.expanded.rubric.matches,70);assert.equal(i.final.rubric.matches,40);assert.equal(i.final.fixtureSha256,b.fixtureSha256);assert.equal(i.expanded.fixtureSha256,a.fixtureSha256);});
test('manual subject is mandatory and exclusively controls evidence even for misleading questions',()=>{const question='The Rise of Nationalism in Europe: Describe the measures introduced by the French revolutionaries to create a sense of collective identity among the French people.',answer='French revolutionaries encouraged a shared national identity.',criteria=[{text:'French revolutionaries encouraged a shared national identity.',weight:2}];const g=gradeSocial({question,answer,criteria,subject:'history'},index,null,writing);assert.equal(g.subject,'history');assert.equal(g.route.mode,'manual');assert.equal(g.score,2);assert.ok(g.retrieved.every(r=>r.subject==='history'));assert.ok(g.items.every(c=>c.sources.every(r=>r.subject==='history')));for(const subject of ['',undefined,'auto','other'])assert.throws(()=>gradeSocial({question,answer,criteria,subject},index,null,writing),/Select History/);});
test('live grading pages have no automatic subject option',()=>{for(let p of ['public/index.html','public/social.html']){const html=fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');assert.ok(html.includes('Select subject'));assert.ok(!html.includes('Auto-classify'));assert.ok(!html.includes('Classify &amp; retrieve'));}});
test('chapter catalog has unique records and retrievable book and class metadata',()=>{
 const rows=get('public/knowledge/chapters.json');
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 for(const r of rows){
  assert.ok(r.book&&r.chapter&&r.grade>=6&&r.grade<=12&&r.text.length>20);
  const hits=index.retrieve(r.subject,r.title,20,r.grade,r.book);
  assert.ok(hits.some(x=>x.id===r.id),r.id);
  assert.ok(hits.every(x=>x.grade===r.grade&&x.book===r.book&&x.subject===r.subject));
 }
});
test('five marks derived from the correct chapter, with no cross-class fallback',()=>{
 const question='The Rise of Nationalism in Europe [5 marks] Describe the measures introduced by the French revolutionaries to create a sense of collective identity among the French people.';
 for(const grade of [undefined,10]){
  const criteria=makeRubric(question,index,'history',grade);
  assert.equal(criteria.length,5);
  assert.ok(criteria.every(c=>c.source==='pc-10-india-and-the-contemporary-world-ii-1-s1'));
  const result=gradeSocial({question,subject:'history',grade,criteria,answer:'The new French tricolour flag replaced the royal standard.'},index,null,writing);
  assert.equal(result.maximum,5);assert.ok(result.items.every(i=>i.grounded));
 }
 assert.deepEqual(makeRubric(question,index,'history',6),[]);
 assert.deepEqual(makeRubric('Describe the lunar rovers of the Apollo programme.',index,'history'),[]);
});
