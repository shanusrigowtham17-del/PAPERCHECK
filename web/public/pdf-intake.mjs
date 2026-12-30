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
export async function extractPages(doc,{from=1,to=doc.numPages}={}){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to>doc.numPages||from>to)throw Error('Choose a valid page range.');
 const pages=[];
 for(let n=from;n<=to;n++){
  const text=pageText(await (await doc.getPage(n)).getTextContent());
  if(!/\p{L}/u.test(text))throw Error('Page '+n+' has no readable text. Upload a searchable PDF or exclude blank answer pages.');
  pages.push(text);
 }
 return {text:pages.join('\n\n'),pages:pages.length};
}
