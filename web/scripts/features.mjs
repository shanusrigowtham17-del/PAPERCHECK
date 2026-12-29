import fs from 'node:fs';import {initSemantic,buildBank,features} from '../public/engine.mjs';
const get=(s)=>JSON.parse(fs.readFileSync(new URL('../'+s,import.meta.url))),write=(s,o)=>fs.writeFileSync(new URL('../work/'+s+'.json',import.meta.url),JSON.stringify(o));
const sem=initSemantic(get('public/semantic.json')),train=get('work/train.json'),bank=buildBank(train,sem);
for(const split of process.argv.slice(2)){
 const rows=get('work/'+split+'.json');let x=rows.map(([q,r,a])=>features(q,r,a,sem,bank).x);
 write(split+'-features',x);console.log(split,x.length,x[0].length);
}
