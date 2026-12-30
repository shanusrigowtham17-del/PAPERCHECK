// Existing portable learned feature encoder and ensemble trained on science answers.
// The model is used as a second opinion; no unsupported Social Studies calibration.
import {initSemantic,score} from './engine.mjs';
export function createVerifier(semantic,model){
 const sem=initSemantic(semantic);
 return (question,result)=>{
  let items=result.items.map(item=>{
   const v=score(question,item.reference,item.evidence,sem,null,model);
   const proposed=item.weight*v.label/2;
   const disagreement=Math.abs(proposed-item.marks)>1e-6;
   const flags=[...item.flags];
   if(disagreement)flags.push('ML and rubric disagree: inspect the evidence before approval');
   if(v.confidence<model.threshold)flags.push('ML prediction is uncertain');
   return {...item,flags,verification:{label:v.label,probabilities:v.probabilities,confidence:v.confidence,proposedMarks:proposed,disagreement}};
  });
  return {...result,items,verification:{status:items.some(i=>i.verification.disagreement)?'review':'agreement',model:'Existing portable semantic ensemble (science-trained)',proposedScore:items.reduce((a,i)=>a+i.verification.proposedMarks,0)+result.languageMarks,disagreements:items.filter(i=>i.verification.disagreement).length,scope:'Advisory only; transfer to Social Studies is unvalidated. Rubric marks remain provisional.'},method:'Evidence-based rubric scoring with a local ML second opinion; teacher confirmation required.'};
 };
}
