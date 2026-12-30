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
  assert.match(s,/id="answerFile" type="file"/);
  assert.doesNotMatch(s,/id="(?:q|a|ocrConfirm|example)"/);
 }
});
test('actual selectable text PDFs feed full RAG grading without any OCR call',async()=>{
 const q=await openPDF(['1. Explain why the French revolutionaries created a sense of collective identity. [5 marks]','2. Describe the growth of nationalism. [3 marks]']);
 const a=await openPDF(['The French revolutionaries introduced the new French flag, replacing the royal standard.','They also elected the National Assembly.']);
 try{
  const qr=await extractPages(q,{ocr:()=>assert.fail('Text PDF should not call OCR')});
  const ar=await extractPages(a,{ocr:()=>assert.fail('Text PDF should not call OCR')});
  assert.equal(qr.scanned,0);assert.equal(ar.scanned,0);
  const questions=splitQuestions(qr.text);assert.equal(questions.length,2);
  const data=['history','geography','civics','chapters'].flatMap(s=>get('knowledge/'+s)),index=new KnowledgeIndex(data),question=questions[0],answer=ar.text;
  const criteria=makeRubric(question,index,'history',10);assert.equal(criteria.length,5);
  const g=createVerifier(get('semantic'),get('model'))(question,gradeSocial({question,answer,subject:'history',grade:10,criteria},index,null,get('knowledge/writing')));
  assert.equal(g.maximum,5);assert.ok(g.score>0);assert.equal(g.items.length,5);assert.ok(g.verification);
 }finally{await q.destroy();await a.destroy()}
});
test('scanned PDF page invokes OCR; quota failure stops extraction instead of using partial text',async()=>{
 let doc={numPages:2,getPage:async n=>({n,getTextContent:async()=>({items:n===1?[{str:'A readable text page with enough words.'}]:[]})})};
 let calls=0;const out=await extractPages(doc,{ocr:async p=>{assert.equal(p.n,2);calls++;return 'Handwritten answer text'}});
 assert.equal(calls,1);assert.equal(out.scanned,1);assert.match(out.text,/Handwritten answer/);
 await assert.rejects(extractPages(doc,{ocr:async()=>{throw Error('Free OCR quota exhausted')}}),/quota exhausted/);
 await assert.rejects(extractPages(doc,{from:2,to:1}),/page range/);
});
