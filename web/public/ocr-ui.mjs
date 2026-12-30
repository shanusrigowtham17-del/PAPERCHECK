import {loadPdf,extractPages,requestOCR,splitQuestions,MAX_FILE} from './pdf-intake.mjs';

export function setupIntake({onChange}){
 const $=id=>document.getElementById(id);
 let question='',answer='',questions=[],qRev=0,aRev=0,qBusy=false,aBusy=false,image=null,rotation=0,qFile=null,aFile=null,qDoc=null,aDoc=null;
 const qStatus=$('questionStatus'),aStatus=$('ocrStatus'),canvas=$('ocrPreview');
 function destroy(doc){if(doc)Promise.resolve(doc.destroy()).catch(()=>{})}
 function display(){
  $('qPreview').textContent=question||'No question extracted.';
  $('aPreview').textContent=answer||'No answer extracted.';
  onChange();
 }
 function questionOptions(text){
  questions=splitQuestions(text);
  $('questionChoice').replaceChildren(...(questions.length>1?[new Option('Select a question','')]:[]),...questions.map((q,i)=>new Option(q.replace(/\s+/g,' ').slice(0,140),String(i))));
  $('questionChoice').disabled=!questions.length;
  $('questionChoiceWrap').hidden=questions.length<=1;
  question=questions.length===1?questions[0]:'';if(question.length>2000){question='';throw Error('Question text is too long. Upload a PDF containing one question or numbered questions.')}
  display();
 }
 $('questionChoice').onchange=()=>{question=questions[Number($('questionChoice').value)]||'';if($('questionChoice').value==='')question='';if(question.length>2000){question='';qStatus.textContent='Selected question is too long. Upload a PDF containing a single question.'}display()};
 function clearQ(){qRev++;qBusy=false;$('questionForceOCR').disabled=false;question='';questions=[];qFile=null;destroy(qDoc);qDoc=null;$('questionFile').value='';$('questionChoice').replaceChildren();$('questionChoiceWrap').hidden=true;$('qExtract').disabled=true;qStatus.textContent='';display()}
 function enablePageOptions(v){for(const id of ['pageFrom','pageTo','answerForceOCR'])$(id).disabled=!v;}
 function clearA(){enablePageOptions(true);aRev++;aBusy=false;answer='';aFile=null;destroy(aDoc);aDoc=null;image=null;rotation=0;$('answerFile').value='';canvas.hidden=true;$('ocrRotate').disabled=true;$('ocrRun').disabled=true;$('answerPages').hidden=true;aStatus.textContent='';display()}
 function draw(){
  const turn=rotation%180!==0,w=turn?image.height:image.width,h=turn?image.width:image.height,scale=Math.min(1,1900/Math.max(w,h));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(image,-image.width*scale/2,-image.height*scale/2,image.width*scale,image.height*scale);canvas.hidden=false;
 }
 $('questionFile').onchange=()=>{
  qRev++;qBusy=false;$('questionForceOCR').disabled=false;destroy(qDoc);qDoc=null;question='';questions=[];$('questionChoiceWrap').hidden=true;$('questionChoice').disabled=true;display();qFile=$('questionFile').files[0]||null;
  $('qExtract').disabled=!qFile;qStatus.textContent=qFile?'Ready to extract the question paper PDF.':'';
 };
 $('qExtract').onclick=async()=>{
  if(qBusy||!qFile)return;const r=++qRev;qBusy=true;question='';questions=[];$('questionChoiceWrap').hidden=true;$('questionForceOCR').disabled=true;display();$('qExtract').disabled=true;qStatus.textContent='Reading question PDF…';
  try{
   const doc=qDoc||await loadPdf(qFile);if(r!==qRev){destroy(doc);return}qDoc=doc;
   const v=await extractPages(doc,{forceOCR:$('questionForceOCR').checked,cancelled:()=>r!==qRev,onProgress:(n,to)=>{qStatus.textContent='Extracting question page '+n+' of '+to+'…'}});
   if(r!==qRev)return;
   questionOptions(v.text);if(!questions.length)throw Error('No questions extracted.');
   qStatus.textContent=v.pages+' page(s) extracted · '+v.scanned+' OCR page(s). '+(questions.length>1?'Select the question to grade.':'Question ready.');
  }catch(e){if(r===qRev){question='';questions=[];$('questionChoiceWrap').hidden=true;display();qStatus.textContent=e.message}}
  finally{if(r===qRev){qBusy=false;$('questionForceOCR').disabled=false;$('qExtract').disabled=!qFile}}
 };
 $('qClear').onclick=clearQ;
 $('answerFile').onchange=async()=>{
  const r=++aRev;aBusy=false;enablePageOptions(true);answer='';destroy(aDoc);aDoc=null;image=null;rotation=0;canvas.hidden=true;$('ocrRun').disabled=true;$('ocrRotate').disabled=true;$('answerPages').hidden=true;display();
  const f=$('answerFile').files[0];aFile=f||null;
  if(!f){aStatus.textContent='';return}
  if(f.size>MAX_FILE){aStatus.textContent='Choose a file below 15 MB.';return}
  if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
   aStatus.textContent='Reading answer PDF…';aBusy=true;
   try{const doc=await loadPdf(f);if(r!==aRev){destroy(doc);return}aDoc=doc;$('pageFrom').max=doc.numPages;$('pageTo').max=doc.numPages;$('pageFrom').value=1;$('pageTo').value=doc.numPages;$('answerPages').hidden=false;$('ocrRun').disabled=false;aStatus.textContent=doc.numPages+' page(s). Select the answer page range, then extract.'}
   catch(e){if(r===aRev)aStatus.textContent=e.message}finally{if(r===aRev)aBusy=false}
   return;
  }
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)){aStatus.textContent='Select a PDF, JPEG, PNG or WebP.';return}
  const url=URL.createObjectURL(f);aBusy=true;
  try{let i=new Image();i.src=url;await i.decode();if(r!==aRev)return;image=i;draw();$('ocrRotate').disabled=false;$('ocrRun').disabled=false;aStatus.textContent='Rotate if necessary, then extract the handwriting.'}
  catch{if(r===aRev)aStatus.textContent='Could not decode the image.'}finally{URL.revokeObjectURL(url);if(r===aRev)aBusy=false}
 };
 $('ocrRotate').onclick=()=>{if(!image||aBusy)return;aRev++;rotation=(rotation+90)%360;draw();answer='';display();aStatus.textContent='Image rotated. Extract again.'};
 for(let id of ['pageFrom','pageTo','answerForceOCR'])$(id).onchange=()=>{if(aBusy)return;answer='';display();aStatus.textContent='Page options changed. Extract the answer again.'};
 $('questionForceOCR').onchange=()=>{if(qBusy)return;question='';questions=[];$('questionChoiceWrap').hidden=true;display();qStatus.textContent='Extraction mode changed. Extract the questions again.'};
 $('ocrClear').onclick=clearA;
 $('ocrRun').onclick=async()=>{
  if(aBusy||(!image&&!aDoc))return;const r=++aRev;aBusy=true;answer='';enablePageOptions(false);display();$('ocrRun').disabled=true;$('ocrRotate').disabled=true;
  aStatus.textContent='Extracting student answer…';
  try{
   let v=image?{text:await requestOCR(canvas),pages:1,scanned:1}:await extractPages(aDoc,{from:Number($('pageFrom').value),to:Number($('pageTo').value),forceOCR:$('answerForceOCR').checked,cancelled:()=>r!==aRev,onProgress:(n,to)=>{aStatus.textContent='Extracting answer page '+n+' of '+to+'…'}});
   if(r!==aRev)return;
   if(v.text.length>10000)throw Error('Answer is too long. Select only the pages for one answer.');
   answer=v.text;display();aStatus.textContent=v.pages+' page(s) extracted · '+v.scanned+' OCR page(s). Answer ready for grading.';
  }catch(e){if(r===aRev){answer='';display();aStatus.textContent=e.message}}
  finally{if(r===aRev){aBusy=false;enablePageOptions(true);$('ocrRun').disabled=!(image||aDoc);$('ocrRotate').disabled=!image}}
 };
 $('questionFile').value='';$('answerFile').value='';
 return {question:()=>question,answer:()=>answer,busy:()=>qBusy||aBusy,ready:()=>!qBusy&&!aBusy&&!!question&&!!answer,reset:()=>{clearQ();clearA()}};
}
