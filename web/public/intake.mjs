import {loadPdf,extractPages,splitQuestions} from './pdf-intake.mjs';
const $=id=>document.getElementById(id);
export function setupIntake({onChange}){
 const choice=$('questionChoice'),from=$('pageFrom'),to=$('pageTo');
 function field(isQ){
  const prefix=isQ?'question':'answer',file=$(prefix+'File'),run=$(isQ?'qExtract':'answerRun'),status=$(prefix+'Status'),preview=$(isQ?'qPreview':'aPreview');
  let doc=null,revision=0,value='',options=[];
  function set(text=''){
   value=text;preview.textContent=text||'No '+prefix+' extracted.';onChange();
  }
  function reset(){
   revision++;doc?.destroy();doc=null;run.disabled=true;status.textContent='';set();
   if(isQ){options=[];choice.replaceChildren();choice.disabled=true;$('questionChoiceWrap').hidden=true}
   else{$('answerPages').hidden=true;from.disabled=to.disabled=false}
  }
  function clear(){file.value='';reset()}
  $(isQ?'qClear':'answerClear').onclick=clear;
  file.value='';
  file.onchange=async()=>{
   reset();const token=revision,f=file.files[0];if(!f)return;
   status.textContent='Opening PDF…';
   try{
    const pdf=await loadPdf(f);if(revision!==token){await pdf.destroy();return}
    doc=pdf;
    if(!isQ){from.max=to.max=doc.numPages;from.value=1;to.value=doc.numPages;$('answerPages').hidden=doc.numPages===1}
    status.textContent=doc.numPages+' page(s) ready.';run.disabled=false;
   }catch(e){if(token===revision)status.textContent=e.message}
  };
  function select(){
   const text=options[choice.selectedIndex]||'';
   set(text.length<=2000?text:'');status.textContent=value?'Question ready.':'Use a shorter, single-question PDF (2,000 characters maximum).';
  }
  if(isQ)choice.onchange=select;
  else for(const input of [from,to])input.oninput=()=>{set();status.textContent='Extract the new page range.'};
  run.onclick=async()=>{
   if(!doc||run.disabled)return;
   const token=++revision;set();run.disabled=true;status.textContent='Extracting text…';
   if(isQ){choice.replaceChildren();choice.disabled=true;$('questionChoiceWrap').hidden=true}
   else from.disabled=to.disabled=true;
   try{
    const {text}=await extractPages(doc,isQ?{}:{from:Number(from.value),to:Number(to.value)});
    if(token!==revision)return;
    if(isQ){
     options=splitQuestions(text);
     for(const t of options)choice.add(new Option(t.slice(0,110)));
     choice.disabled=$('questionChoiceWrap').hidden=options.length<=1;select();
    }else{
     if(text.length>10000)throw Error('Select fewer answer pages (10,000 characters maximum).');
     set(text);status.textContent='Answer ready.';
    }
   }catch(e){if(token===revision)status.textContent=e.message}
   finally{if(token===revision){run.disabled=false;if(!isQ)from.disabled=to.disabled=false}}
  };
  return {clear,get:()=>value};
 }
 const q=field(true),a=field(false);
 return {question:q.get,answer:a.get,ready:()=>!!q.get()&&!!a.get(),reset(){q.clear();a.clear()}};
}
