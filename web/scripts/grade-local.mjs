// Local neural-verifier profile. Invoke through grade_local.py.
import fs from 'node:fs';import {initSemantic,buildBank,features,probabilities,argmax} from '../public/engine.mjs';
const read=s=>JSON.parse(fs.readFileSync(new URL('../'+s,import.meta.url))),sem=initSemantic(read('public/semantic.json')),bank=buildBank(read('public/bank.json'),sem),model=read('model-nli.json');
const q=JSON.parse(fs.readFileSync(0,'utf8'));const f=features(q.question,q.reference,q.answer,sem,bank),[c,e,n]=q.nli,p=probabilities([c,e,n,e-c,Math.log((e+1e-6)/(c+1e-6)),...f.x],model),label=argmax(p);console.log(JSON.stringify({label,probabilities:p,confidence:p[label],review:label===1||p[label]<model.threshold,examples:f.examples}));
