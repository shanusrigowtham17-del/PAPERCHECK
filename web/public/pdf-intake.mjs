// PDF text is extracted on-device; image-only pages use the existing handwriting OCR endpoint.
export const MAX_PAGES=20,MAX_FILE=15_000_000;
const tidy=s=>s.replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').trim();
export function pageText(content){
 let out='',lastY=null;
 for(const item of content.items||[]){
  if(typeof item.str!=='string')continue;
  let y=item.transform?.[5];
  if(lastY!=null&&y!=null&&Math.abs(y-lastY)>3&&out&&!out.endsWith('\n'))out+='\n';
  out+=item.str+(item.hasEOL?'\n':' ');lastY=y;
 }
 return tidy(out);
}
export function splitQuestions(text){
 const t=tidy(text);if(!t)return [];
 // Numbered questions must start a line. Preserve multiline wording and mark values.
 const lines=t.split('\n'),chunks=[];let current=[],started=false;
 const numbered=/^\s*(?:Q(?:uestion)?\s*\.?\s*)?\d{1,3}\s*[.)\-:]\s*\S/i;
 for(const line of lines){
  if(numbered.test(line)){if(started&&current.length)chunks.push(current.join('\n').trim());current=[line];started=true;}
  else current.push(line);
 }
 if(started&&current.length)chunks.push(current.join('\n').trim());
 return chunks.length>1?chunks.filter(Boolean):[t];
}
export async function loadPdf(file){
 if(!file||file.size>MAX_FILE)throw Error('Choose a PDF below 15 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('This is not a valid PDF.');
 const lib=await import('/vendor/pdfjs/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/pdf.worker.min.mjs';
 const task=lib.getDocument({data:bytes,cMapUrl:'/vendor/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/vendor/pdfjs/standard_fonts/',wasmUrl:'/vendor/pdfjs/wasm/',isEvalSupported:false});
 try{const doc=await task.promise;if(doc.numPages>MAX_PAGES){await doc.destroy();throw Error('Use a PDF of at most '+MAX_PAGES+' pages.')}return doc;}catch(e){await task.destroy();throw e}
}
export function encodeCanvas(canvas){
 let encoded=canvas.toDataURL('image/jpeg',.87);
 for(let q=.78;encoded.length>1_320_000&&q>=.36;q-=.1)encoded=canvas.toDataURL('image/jpeg',q);
 if(encoded.length>1_320_000)throw Error('Page exceeds the free OCR size limit. Reduce the scan resolution.');
 return encoded;
}
export async function requestOCR(canvas){
 const response=await fetch('/api/ocr',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:encodeCanvas(canvas)})});
 let result;try{result=await response.json()}catch{throw Error('OCR service returned an invalid response.')}
 if(!response.ok||!result.text?.trim())throw Error(result.error||'No text recognized.');
 return result.text.trim();
}
export async function renderPage(page){
 const p=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(3,1900/Math.max(p.width,p.height))});
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 await page.render({canvasContext:ctx,viewport}).promise;return canvas;
}
export async function extractPages(doc,{from=1,to=doc.numPages,forceOCR=false,onProgress=()=>{},ocr=async p=>requestOCR(await renderPage(p)),cancelled=()=>false}={}){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to>doc.numPages||from>to)throw Error('Choose a valid page range.');
 let pages=[],scanned=0;
 for(let n=from;n<=to;n++){
  if(cancelled())throw Error('Extraction cancelled.');
  onProgress(n,to);
  const p=await doc.getPage(n);let text=forceOCR?'':pageText(await p.getTextContent());
  // Ignore sparse page numbers and scan labels. Use OCR for pages without useful selectable text.
  if(forceOCR||text.replace(/[^\p{L}\p{N}]/gu,'').length<12){text=await ocr(p);scanned++}
  if(!text.trim())throw Error('No extractable content on page '+n+'.');
  pages.push(text);
 }
 return {text:pages.join('\n\n'),pages:pages.length,scanned};
}
