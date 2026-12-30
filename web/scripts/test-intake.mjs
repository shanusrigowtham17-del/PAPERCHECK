import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pageText,splitQuestions,extractPages} from '../public/pdf-intake.mjs';
import {KnowledgeIndex,makeRubric,gradeSocial} from '../public/social-engine.mjs';
import {createVerifier} from '../public/social-verify.mjs';
const get=p=>JSON.parse(fs.readFileSync(new URL('../public/'+p+'.json',import.meta.url)));
// Construct a genuine PDF with a standard font, content stream and xref table.
function pdf(lines){
 const stream='BT /F1 12 Tf 50 750 Td '+lines.map((s,i)=>(i?'0 -18 Td ':'')+'('+s.replace(/[()\\]/g,'\\$&')+') Tj').join('\n')+' ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream'];
 let content='%PDF-1.4\n',offsets=[0];
 for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(content));content+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 let xref=Buffer.byteLength(content);content+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new Uint8Array(Buffer.from(content));
}
async function openPDF(lines){
 globalThis.DOMMatrix??=class {};globalThis.ImageData??=class {};globalThis.Path2D??=class {};
 const lib=await import('pdfjs-dist/legacy/build/pdf.mjs');
 return lib.getDocument({data:pdf(lines),isEvalSupported:false,standardFontDataUrl:new URL('../node_modules/pdfjs-dist/standard_fonts/',import.meta.url).pathname}).promise;
}
test('file-only UI removes typed responses, verification checkbox and bypass examples',()=>{
 for(let f of ['index','social']){
  let s=fs.readFileSync(new URL('../public/'+f+'.html',import.meta.url),'utf8');
  assert.match(s,/id="questionFile" type="file" accept="\.pdf,application\/pdf"/);
  assert.match(s,/id="answerFile" type="file" accept="\.pdf,application\/pdf"/);
  assert.doesNotMatch(s,/id="(?:q|a|ocrConfirm|example)"/);
 }
});
test('actual selectable text PDFs feed full RAG grading locally',async()=>{
 const q=await openPDF(['1. Explain why the French revolutionaries created a sense of collective identity. [5 marks]','2. Describe the growth of nationalism. [3 marks]']);
 const a=await openPDF(['The French revolutionaries introduced the new French flag, replacing the royal standard.','They also elected the National Assembly.']);
 try{
  const qr=await extractPages(q);
  const ar=await extractPages(a);
  assert.equal(qr.pages,1);assert.equal(ar.pages,1);
  const questions=splitQuestions(qr.text);assert.equal(questions.length,2);
  const data=['history','geography','civics','chapters'].flatMap(s=>get('knowledge/'+s)),index=new KnowledgeIndex(data,get('knowledge/lsa')),question=questions[0],answer=ar.text;
  const criteria=makeRubric(question,index,'history',10);assert.equal(criteria.length,5);
  const g=createVerifier(get('semantic'),get('model'))(question,gradeSocial({question,answer,subject:'history',grade:10,criteria},index,null,get('knowledge/writing')));
  assert.equal(g.maximum,5);assert.ok(g.score>0);assert.equal(g.items.length,5);assert.ok(g.verification);
 }finally{await q.destroy();await a.destroy()}
});
test('image-only pages stop grading and invalid ranges fail',async()=>{
 const doc={numPages:2,getPage:async n=>({getTextContent:async()=>({items:[{str:n===1?'Text page':'2'}]})})};
 await assert.rejects(extractPages(doc),/Page 2/);
 await assert.rejects(extractPages(doc,{from:2,to:1}),/page range/);
});
test('Python projection reproduces SQLite similarity and respects scope',()=>{
 const rows=['history','geography','civics','chapters'].flatMap(s=>get('knowledge/'+s));
 const index=new KnowledgeIndex(rows,get('knowledge/lsa'));
 const q='How did French revolutionaries create a sense of collective identity?';
 const [top]=index.retrieve('history',q,5,10);
 assert.match(top.title,/collective identity/);
 assert.ok(Math.abs(top.similarity-.77410667765)<1e-6);
 assert.ok(index.retrieve('geography',q,5,9).every(r=>r.grade===9&&r.subject==='geography'));
 assert.deepEqual(index.retrieve('history','zzqxv'),[]);
});
