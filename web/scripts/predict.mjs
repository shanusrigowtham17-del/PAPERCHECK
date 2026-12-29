// Freeze predictions before human test labels are read.
import fs from 'node:fs';import {initSemantic,buildBank,features,score,probabilities,argmax} from '../public/engine.mjs';
const get=s=>JSON.parse(fs.readFileSync(new URL('../'+s,import.meta.url)));
const sem=initSemantic(get('public/semantic.json')),bank=buildBank(get('public/bank.json'),sem),enhanced=process.argv.includes('--nli'),model=get(enhanced?'model-nli.json':'public/model.json');
for(const split of ['test-ua','test-uq','test-ud']){
 let rows=get('work/'+split+'.json'),nli=enhanced?get('work/'+split+'-nli.json'):null;
 let out=rows.map(([q,r,a,id],i)=>{
   let z;
   if(nli){let f=features(q,r,a,sem,bank),[c,e,n]=nli[i],p=probabilities([c,e,n,e-c,Math.log((e+1e-6)/(c+1e-6)),...f.x],model);z={label:argmax(p),confidence:Math.max(...p),probabilities:p}}
   else z=score(q,r,a,sem,bank,model);
   return {split,id,prediction:z.label,p:z.probabilities,confidence:z.confidence,review:z.label===1||z.confidence<model.threshold};
 });
 fs.writeFileSync(new URL('../work/'+split+(enhanced?'-nli':'')+'-predictions.json',import.meta.url),JSON.stringify(out));console.log('Frozen',split,out.length,enhanced?'local NLI':'web');
}
