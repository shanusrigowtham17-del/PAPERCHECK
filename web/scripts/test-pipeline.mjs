import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {KnowledgeIndex,makeRubric,gradeSocial} from '../public/social-engine.mjs';
import {createVerifier} from '../public/social-verify.mjs';
const get=p=>JSON.parse(fs.readFileSync(new URL('../public/'+p+'.json',import.meta.url)));
const index=new KnowledgeIndex(['history','geography','civics','chapters'].flatMap(s=>get('knowledge/'+s)));
const writing=get('knowledge/writing'),verify=createVerifier(get('semantic'),get('model'));
test('model disagreement is visible and never silently changes an unvalidated rubric score',()=>{
 const question='The Rise of Nationalism in Europe [5 marks] Describe the measures introduced by the French revolutionaries to create a sense of collective identity among the French people.';
 const input={subject:'history',grade:10,question,answer:'A new French tricolour flag replaced the royal standard.',criteria:makeRubric(question,index,'history',10)};
 const base=gradeSocial(input,index,null,writing),final=verify(question,base);
 assert.equal(final.maximum,5);assert.equal(final.score,base.score);assert.equal(final.items.length,5);
 assert.ok(final.items.every(i=>i.verification.probabilities.length===3&&Math.abs(i.verification.probabilities.reduce((a,b)=>a+b,0)-1)<1e-5));
 assert.equal(final.verification.disagreements,final.items.filter(i=>i.verification.disagreement).length);
});
