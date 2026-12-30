export function setupOCR({onText,onChange}){
 const $=id=>document.getElementById(id),input=$('answerImage'),canvas=$('ocrPreview'),status=$('ocrStatus'),run=$('ocrRun'),confirm=$('ocrConfirm');
 let image=null,rotation=0,used=false,busy=false,revision=0;
 function reset(){revision++;image=null;rotation=0;used=false;confirm.checked=false;confirm.disabled=true;input.value='';canvas.hidden=true;run.disabled=true;$('ocrRotate').disabled=true;status.textContent='';}
 function invalidate(){if(used){confirm.checked=false;onChange()}}
 function render(){
  if(!image)return;const turn=rotation%180!==0,w=turn?image.height:image.width,h=turn?image.width:image.height,scale=Math.min(1,1900/Math.max(w,h));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(image,-image.width*scale/2,-image.height*scale/2,image.width*scale,image.height*scale);canvas.hidden=false;
 }
 async function select(file){
  const r=++revision;image=null;used=false;confirm.checked=false;confirm.disabled=false;run.disabled=true;$('ocrRotate').disabled=true;canvas.hidden=true;onChange();
  if(!file){reset();return;}
  used=true;
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>15_000_000){status.textContent='Choose a JPEG, PNG or WebP image below 15 MB.';return}
  let url=URL.createObjectURL(file);
  try{let i=new Image();i.src=url;await i.decode();if(revision!==r)return;image=i;rotation=0;render();status.textContent='Rotate if needed, then extract. The image is sent to OCR.space when you click Extract.';run.disabled=false;$('ocrRotate').disabled=false}
  catch{if(revision===r)status.textContent='Could not decode the selected image.'}finally{URL.revokeObjectURL(url)}
 }
 input.onchange=()=>select(input.files[0]);
 $('ocrRotate').onclick=()=>{revision++;rotation=(rotation+90)%360;render();invalidate();status.textContent='Image rotated. Extract or verify the manually entered transcript.';};
 $('ocrClear').onclick=()=>{reset();onChange()};
 run.onclick=async()=>{
  if(busy||!image)return;const r=revision;busy=true;run.disabled=true;$('ocrRotate').disabled=true;input.disabled=true;confirm.checked=false;onChange();status.textContent='Recognizing handwriting…';
  try{
   let encoded=canvas.toDataURL('image/jpeg',.87);
   for(let q=.78;encoded.length>1_320_000&&q>=.36;q-=.1)encoded=canvas.toDataURL('image/jpeg',q);
   if(encoded.length>1_320_000)throw Error('Image remains over the 1 MB free API limit. Crop or resize it and try again.');
   const response=await fetch('/api/ocr',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:encoded})});
   const result=await response.json();if(!response.ok||!result.text)throw Error(result.error||'No OCR text returned.');
   if(r!==revision)return;used=true;confirm.disabled=false;onText(result.text);confirm.checked=false;status.textContent='Extracted with '+result.provider+'. Compare every line with the image, correct any errors, then confirm the transcript.';
  }catch(e){if(r===revision)status.textContent=e.message+' You may manually transcribe and confirm the answer.'}
  finally{busy=false;input.disabled=false;run.disabled=!image;$('ocrRotate').disabled=!image}
 };
 confirm.onchange=onChange;
 reset();
 return {invalidate,reset,requiresReview:()=>used,verified:()=>!used||confirm.checked,busy:()=>busy};
}
