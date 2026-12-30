import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readHandwriting} from '../api/ocr.mjs';
import {KnowledgeIndex,makeRubric,gradeSocial} from '../public/social-engine.mjs';
import {createVerifier} from '../public/social-verify.mjs';
const get=p=>JSON.parse(fs.readFileSync(new URL('../public/'+p+'.json',import.meta.url)));
const index=new KnowledgeIndex(['history','geography','civics','chapters'].flatMap(s=>get('knowledge/'+s)));
const writing=get('knowledge/writing'),verify=createVerifier(get('semantic'),get('model'));
const image='data:image/jpeg;base64,'+Buffer.from([255,216,255,217]).toString('base64');
test('OCR integration uses handwriting engine and approved endpoint; provider response requires review',async()=>{
 const result=await readHandwriting({image},{key:'test-key',fetcher:async (url,opts)=>{
  assert.equal(url,'https://api.ocr.space/parse/image');assert.equal(opts.headers.apikey,'test-key');assert.equal(opts.body.get('OCREngine'),'3');
  return new Response(JSON.stringify({OCRExitCode:1,IsErroredOnProcessing:false,ParsedResults:[{ParsedText:'Sample handwritten text'}]}),{status:200});
 }});
 assert.equal(result.text,'Sample handwritten text');assert.ok(result.reviewRequired);
});
test('invalid images never reach provider; quota and failed recognition are surfaced',async()=>{
 await assert.rejects(readHandwriting({image:'data:image/jpeg;base64,aGVsbG8='},{fetcher:()=>assert.fail()}),/Invalid image/);
 await assert.rejects(readHandwriting({image},{fetcher:async()=>new Response('',{status:429})}),e=>e.status===429);
 await assert.rejects(readHandwriting({image},{fetcher:async()=>new Response(JSON.stringify({OCRExitCode:2,IsErroredOnProcessing:true}),{status:200})}),e=>e.status===422);
});
test('model disagreement is visible and never silently changes an unvalidated rubric score',()=>{
 const question='The Rise of Nationalism in Europe [5 marks] Describe the measures introduced by the French revolutionaries to create a sense of collective identity among the French people.';
 const input={subject:'history',grade:10,question,answer:'A new French tricolour flag replaced the royal standard.',criteria:makeRubric(question,index,'history',10)};
 const base=gradeSocial(input,index,null,writing),final=verify(question,base);
 assert.equal(final.maximum,5);assert.equal(final.score,base.score);assert.equal(final.items.length,5);
 assert.ok(final.items.every(i=>i.verification.probabilities.length===3&&Math.abs(i.verification.probabilities.reduce((a,b)=>a+b,0)-1)<1e-5));
 assert.equal(final.verification.disagreements,final.items.filter(i=>i.verification.disagreement).length);
});
