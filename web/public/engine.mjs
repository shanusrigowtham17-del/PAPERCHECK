// Shared portable inference: training, benchmark and browser all call these features.
const STOP=new Set('a an the to of in on at for is are was were be been it its this that these those with by as from or and but if then they them their he she his her you your we our i me my do does did can could would should have has had will shall which what how who where when why there here'.split(' '));
const NEG=new Set(['no','not','never','none','cannot','without','neither','nor','false']);
export function norm(s){return s.toLowerCase().replace(/’/g,"'").replace(/n\x27t\b/g,' not').replace(/[^a-z0-9.+%<>\-=]+/g,' ').trim().replace(/\s+/g,' ')}
const words=s=>norm(s).match(/[a-z]+|\d+(?:\.\d+)?|[%<>=+-]/g)||[];
const stem=w=>w.length>5?w.replace(/(?:ing|ied|ies|ed|es|s)$/,''):w.length>3?w.replace(/s$/,''):w;
const content=s=>words(s).filter(w=>!STOP.has(w)).map(stem);
const set=x=>new Set(x), diff=(a,b)=>new Set([...a].filter(x=>!b.has(x))), inter=(a,b)=>[...a].filter(x=>b.has(x));
const ratio=(a,b)=>a/Math.max(1,b), overlap=(a,b)=>{const n=inter(a,b).length;return [ratio(n,a.size),ratio(n,b.size),ratio(n,a.size+b.size-n)]};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const clamp=x=>Math.max(0,Math.min(1,x));
function grams(s,n){const x=' '+s+' ',g=new Set();for(let i=0;i<=x.length-n;i++)g.add(x.slice(i,i+n));return g}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0)%4096}
export function sparse(s){let d=new Map(),add=(s,v)=>{let k=hash(s);d.set(k,(d.get(k)||0)+v)};let w=words(s).map(stem);w.forEach((x,i)=>{add('w'+x,2);if(i)add('b'+w[i-1]+' '+x,0.7);for(let n of [3,4])for(let k of grams(x,n))add('c'+k,0.5)});
 let t=[...d].map(([i,v])=>[i,Math.log1p(v)]), l=Math.sqrt(t.reduce((a,[,v])=>a+v*v,0))||1;return t.map(([i,v])=>[i,v/l]);}
const dot=(a,b)=>{let t=0;for(let i=0;i<a.length;i++)t+=a[i]*b[i];return t};
function unit(a){const n=Math.sqrt(dot(a,a))||1;return a.map(x=>x/n)}
function decode(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
export function initSemantic(config){const raw=new Int8Array(decode(config.weights).buffer);return {dim:config.dim,raw,scale:config.scale,idf:config.idf}}
const memo=new Map();
function repr(s,sem){let n=norm(s),ck=n;if(memo.has(ck))return memo.get(ck);let w=words(s),c=content(s),v=new Float32Array(sem.dim);
 for(let [i,weight] of sparse(s))for(let k=0;k<sem.dim;k++)v[k]+=weight*sem.raw[i*sem.dim+k]*sem.scale[k];
 const a={n,w,c,ws:set(w),cs:set(c),v:unit(v),g2:grams(n,2),g3:grams(n,3),g4:grams(n,4),nums:set(w.filter(x=>/^\d/.test(x))),neg:w.filter(x=>NEG.has(x)).length};if(memo.size>30000)memo.clear();memo.set(ck,a);return a;}
function lcs(a,b){let prev=new Uint16Array(b.length+1);for(let x of a){let cur=new Uint16Array(b.length+1);for(let i=0;i<b.length;i++)cur[i+1]=x===b[i]?prev[i]+1:Math.max(cur[i],prev[i+1]);prev=cur}return prev[b.length]}
function fuzzy(a,b){if(a===b)return 1;if(a.length<3||b.length<3)return 0;return overlap(grams(a,3),grams(b,3))[2]}
function fuzzyCoverage(a,b){return mean([...a].map(x=>Math.max(0,...[...b].map(y=>fuzzy(x,y)))))}
function sign(a){return ['yes','true','agree','correct'].includes(a.w[0])?1:['no','false','disagree','incorrect'].includes(a.w[0])?-1:0}
const cues=['more','less','increase','decrease','higher','lower','same','different','larger','smaller','before','after','hot','cold','gain','lose','positive','negative','push','pull','up','down','left','right','solid','liquid','gas','float','sink','attract','repel'];
function pair(a,r,q,sem){
 const x=diff(a.cs,q.cs),y=diff(r.cs,q.cs), wt=t=>sem.idf[t]||2.5, sum=t=>[...t].reduce((z,k)=>z+wt(k),0), common=inter(x,y),l=lcs(a.c,r.c);
 let order=sign(a)*sign(r), ca=cues.filter(x=>a.ws.has(x)),cr=cues.filter(x=>r.ws.has(x));
 return [a.w.length,r.w.length,q.w.length,a.cs.size,r.cs.size,ratio(a.w.length,r.w.length),ratio(r.w.length,a.w.length),...overlap(a.cs,r.cs),...overlap(a.ws,r.ws),...overlap(x,y),...overlap(a.cs,q.cs),...overlap(r.cs,q.cs),...overlap(a.g2,r.g2),...overlap(a.g3,r.g3),...overlap(a.g4,r.g4),...overlap(a.nums,r.nums),Number(a.nums.size>0),Number(r.nums.size>0),Number(a.n===r.n),Number(a.neg!==r.neg),a.neg,r.neg,sign(a),sign(r),order,Number(order===-1),x.size,y.size,ratio(sum(common),sum(y)),ratio(sum(common),sum(x)),ratio(l,a.c.length),ratio(l,r.c.length),fuzzyCoverage(x,y),fuzzyCoverage(y,x),dot(a.v,r.v),dot(q.v,a.v),dot(q.v,r.v),dot(a.v,r.v)-dot(q.v,a.v),...overlap(set(ca),set(cr)),Number(/\b(don.t know|idk|no idea|not sure|i forgot)\b/.test(a.n)),Number(/\b(why|explain|describe|how)\b/.test(q.n)),Number(/\b(because|therefore|since|then|so)\b/.test(a.n)),Number(/\b(because|therefore|since|then|so)\b/.test(r.n))];
}
export function buildBank(rows,sem){const groups=new Map();for(let [q,r,a,l] of rows){const key=norm(q)+'\n'+norm(r);if(!groups.has(key))groups.set(key,[]);groups.get(key).push({a:repr(a,sem),text:a,label:l})}return groups}
function retrieve(q,r,a,bank){const group=bank?.get(q.n+'\n'+r.n)||[];const hits=group.filter(z=>z.a.n!==a.n).map(z=>({...z,sim:.5*dot(a.v,z.a.v)+.3*overlap(a.cs,z.a.cs)[2]+.2*overlap(a.g3,z.a.g3)[2]})).sort((a,b)=>b.sim-a.sim);let v=[];
 if(hits.length){const vote=hits.map(z=>Math.exp(9*(z.sim-hits[0].sim))),total=vote.reduce((a,b)=>a+b,0);
 for(let l=0;l<3;l++){const h=hits.filter(z=>z.label===l);v.push(h.length/hits.length,h[0]?.sim??-1,mean(h.slice(0,3).map(z=>z.sim)),vote.reduce((s,w,i)=>s+(hits[i].label===l?w:0),0)/total,mean(hits.slice(0,5).map(z=>Number(z.label===l))),Number(hits[0].label===l));}
 }else v=Array(18).fill(-1);
 return {v,hits:hits.slice(0,3).map(z=>({text:z.text,label:z.label,similarity:z.sim}))};}
export function features(question,reference,answer,sem,bank){let q=repr(question,sem),r=repr(reference,sem),a=repr(answer,sem),p=pair(a,r,q,sem),ret=retrieve(q,r,a,bank);return {x:p.concat(ret.v),examples:ret.hits}}
export function rank(query,passages,sem){const q=repr(query,sem);return passages.map((text,i)=>{const r=repr(text,sem);return {text,id:i+1,similarity:.6*dot(q.v,r.v)+.4*overlap(q.cs,r.cs)[0]}}).sort((a,b)=>b.similarity-a.similarity).slice(0,3)}
function predictTree(x,t){let i=0;while(t[i][0]>=0){let [f,th,l,r]=t[i];i=x[f]<=th?l:r}return t[i].slice(4)}
export function probabilities(x,model){let p=[0,0,0],logits=model.bias.slice();for(let i=0;i<model.boost.length;i++)logits[i%3]+=predictTree(x,model.boost[i])[0];let m=Math.max(...logits),b=logits.map(v=>Math.exp(v-m)),sum=b.reduce((a,b)=>a+b,0);for(let t of model.forest){let r=predictTree(x,t);r.forEach((v,i)=>p[i]+=v/model.forest.length)}return p.map((v,i)=>(1-model.mix)*v+model.mix*b[i]/sum)}
export const argmax=p=>p.indexOf(Math.max(...p));
export function score(q,r,a,sem,bank,model){const f=features(q,r,a,sem,bank),p=probabilities(f.x,model),label=argmax(p);return {label,probabilities:p,examples:f.examples,confidence:p[label]}}
export function grade({question,criteria,answer,notes=''},sem,bank,model){if(!question.trim()||!answer.trim()||!criteria.length)throw Error('Question, rubric and answer are required.');const chunks=notes.split(/\n+/).flatMap(s=>s.match(/\S+(?:\s+\S+){0,74}/g)||[]).filter(Boolean);
 const sentences=answer.match(/[^.!?\n]+[.!?]?/g)||[answer];let items=criteria.map(c=>{let refs=c.text.split('\n').map(s=>s.trim()).filter(Boolean),weight=Number(c.weight);if(!refs.length||!Number.isFinite(weight)||weight<=0)throw Error('Every criterion needs valid text and positive marks.');
 let evidence=criteria.length>1&&sentences.length>1?rank(refs[0],sentences,sem)[0].text:answer,results=refs.map(r=>({...score(question,r,evidence,sem,bank,model),reference:r}));let best=results.sort((a,b)=>(b.probabilities[2]+b.probabilities[1]/2)-(a.probabilities[2]+a.probabilities[1]/2))[0];const flags=[];if(best.confidence<model.threshold)flags.push('Low confidence');if(best.label===1)flags.push('Partial credit');if(refs.length>1)flags.push('Alternative wording: verify');if(criteria.length>1)flags.push('Multi-criterion answer: verify');
 return {...best,evidence,weight,marks:best.label*weight/2,flags,sources:rank(question+' '+best.reference,chunks,sem),feedback:best.label===2?'The model found evidence of the required concept.':best.label===1?'Some evidence matches; verify the missing or incomplete concept.':'The model did not find sufficient supporting evidence; check for alternate valid phrasing.'};});
 return {items,score:items.reduce((s,c)=>s+c.marks,0),maximum:items.reduce((s,c)=>s+c.weight,0),review:items.some(c=>c.flags.length)};
}
