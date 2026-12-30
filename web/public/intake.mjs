import {loadPdf,extractPages,splitQuestions} from './pdf-intake.mjs';
const $=id=>document.getElementById(id);
export function setupIntake({onChange}){
 const choice=$('questionChoice'),file=$('questionFile'),run=$('qExtract');
 const status=$('questionStatus'),preview=$('qPreview'),answer=$('studentAnswer');
 let doc=null,revision=0,value='',options=[];
 function clearSelection(){
  value='';options=[];choice.replaceChildren();choice.disabled=true;
  $('questionChoiceWrap').hidden=true;preview.textContent='No question extracted.';onChange();
 }
 function resetQuestion(){
  revision++;doc?.destroy();doc=null;run.disabled=true;status.textContent='';clearSelection();
 }
 function clear(){file.value='';resetQuestion()}
 $('qClear').onclick=clear;
 file.value='';answer.value='';
 answer.oninput=onChange;
 file.onchange=async()=>{
  resetQuestion();const token=revision,f=file.files[0];if(!f)return;
  status.textContent='Opening PDF…';
  try{
   const pdf=await loadPdf(f);if(revision!==token){await pdf.destroy();return}
   doc=pdf;status.textContent=doc.numPages+' page(s) ready.';run.disabled=false;
  }catch(e){if(token===revision)status.textContent=e.message}
 };
 function select(){
  const text=options[choice.selectedIndex]||'';
  value=text.length<=2000?text:'';
  preview.textContent=value||'No question extracted.';
  status.textContent=value?'Question ready.':'Use a shorter, single-question PDF (2,000 characters maximum).';
  onChange();
 }
 choice.onchange=select;
 run.onclick=async()=>{
  if(!doc||run.disabled)return;
  const token=++revision;clearSelection();run.disabled=true;status.textContent='Extracting text…';
  try{
   const {text}=await extractPages(doc);
   if(token!==revision)return;
   options=splitQuestions(text);
   for(const t of options)choice.add(new Option(t.slice(0,110)));
   choice.disabled=$('questionChoiceWrap').hidden=options.length<=1;select();
  }catch(e){if(token===revision)status.textContent=e.message}
  finally{if(token===revision)run.disabled=false}
 };
 return {question:()=>value,answer:()=>answer.value.trim(),ready:()=>!!value&&!!answer.value.trim(),reset(){answer.value='';clear()}};
}
