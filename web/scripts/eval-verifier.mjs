import fs from 'node:fs';
import {KnowledgeIndex,gradeSocial} from '../public/social-engine.mjs';
import {createVerifier} from '../public/social-verify.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url))),get=p=>read('public/'+p+'.json');
const index=new KnowledgeIndex(['history','geography','civics','chapters'].flatMap(s=>get('knowledge/'+s))),writing=get('knowledge/writing'),verify=createVerifier(get('semantic'),get('model'));
let rows=[];
for(let file of ['social-cases','social-holdout-v2','social-final-check']){
 let data=read('fixtures/'+file+'.json'),cases=Array.isArray(data)?data:data.rubric;
 for(let c of cases)for(let [answer,expected] of c.answers){
  const g=verify(c.question,gradeSocial({question:c.question,subject:c.subject,answer,criteria:c.criteria},index,null,writing));rows.push({suite:file,subject:c.subject,expected,rubric:g.score,ml:g.verification.proposedScore,disagreements:g.verification.disagreements});
 }
}
const out={scope:'Previously used synthetic development answers; no independent human labels. ML advisory predictions are not calibrated for social studies.',n:rows.length,rubricExact:rows.filter(r=>r.rubric===r.expected).length,mlExact:rows.filter(r=>r.ml===r.expected).length,disagreements:rows.filter(r=>r.disagreements>0).length,rows};
fs.writeFileSync(new URL('../public/social-verifier-metrics.json',import.meta.url),JSON.stringify(out,null,2));console.log(JSON.stringify({...out,rows:undefined}));
