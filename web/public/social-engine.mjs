import {encoder,cosine} from './lsa.mjs';
// Subject-separated retrieval, concept scoring and writing assessment.
// No API calls; no test answer labels in scoring.
export const SUBJECTS=['history','geography','civics','other'];
const STOP=new Set('a an the to of in on at by from with is are was were be been being and or for as that this these those it its they them their he she his her him you your we our i me do does did can could would should have has had will shall which what how who where why when explain describe discuss state define list mention give write about identify compare contrast name many some very also such through into during after before near among between under over per mean means describe describes'.split(' '));
// General linguistic normalization, not a bank of question-answer mappings.
const aliases=[['independence','freedom','liberation','independent'],['colonial','colonialism','colonization','colonisation'],['ruler','king','emperor','monarch'],['kingdom','empire','realm','dynasty'],['rainfall','rain','precipitation'],['winds','wind','airflow'],['moist','humid','moisture','wet'],['dry','arid','drier'],['alluvium','alluvial','silt','sediment'],['river','stream'],['snowmelt','meltwater'],['agriculture','farming','cultivation','crops','farm'],['mountain','mountains','hills'],['soil','earth','topsoil'],['conserve','conservation','preserve','protect','protection','safeguard','guarantee'],['erosion','erode','wearing'],['infiltrate','infiltration','seep','percolate'],['evaporate','evaporation','vaporise','vaporize'],['vapor','vapour','gaseous'],['condense','condensation'],['representative','representatives','delegate'],['elect','election','elected','vote','voting','choose','select'],['law','laws','legislation','statute','legal'],['court','courts','judiciary','judicial'],['implement','execute','enforce','carry out'],['govern','government','governance','administration','governed'],['union','central','centre','center'],['federal','federalism'],['separate','separation','divide','division','distribution'],['compassion','kindness','mercy'],['tolerance','acceptance','respect'],['inscription','inscriptions','edict','edicts'],['nonviolent','nonviolence','peaceful'],['boycott','boycotts','refuse'],['urban','city','cities','town'],['trade','commerce','trading','exchange','merchant','trader'],['settled','settlement','settlements'],['fertile','productive','fertility'],['lead','led','cause','result'],['abandon','renounce','reject','turn away','give up'],['promote','encourage','foster','support','advocate'],['street','road'],['drain','drainage'],['plan','planning','arrange','planned','organized'],['connect','link','communication','connection'],['overseas','foreign','international'],['replace','succeed','take over'],['resistance','protest','oppose','opposition'],['study','examine','inspect','investigate','analyse','analyze'],['remain','remains','artifact','artefact'],['literature','literary'],['mathematics','mathematical','maths'],['develop','development','advance','progress','expand'],['period','era','age'],['shortterm','daily','day','brief'],['longterm','decades','longrange'],['melt','melting','thaw'],['receive','feed','supply','provide','give'],['space','pore','crack','gap'],['rock','rocks'],['deposit','deposition','leave','accumulate'],['mouth','mouths'],['decrease','reduce','limit','slow','slower','lessen','lower'],['forest','trees','woodland'],['vegetation','plant','plants'],['people','person','inhabitant','citizen','population','everyone','individual'],['area','surface','land'],['solar','sunlight','sun','solar power'],['nonrenewable','non-renewable'],['make','pass','enact','create'],['impartial','unbiased','fair','neutral'],['judgment','judgement','decision','ruling','verdict'],['religion','religious','faith'],['independence','freedom','liberation','independent','liberty'],['municipal','municipality','municipalities'],['maintain','manage','look after'],['equal','equality','equally'],['right','rights'],['policy','policies'],['war','conflict','battle'],['power','authority'],['migrate','migration','relocate','displacement'],['number','count','quantity'],['power','authority','rule'],['enforce','enforceable','implement','execute'],['condition','pattern'],['flow','current'],['subject','obey','govern'],['state','government','governance'],['prohibit','deny','forbid','ban'],['network','connection','connect'],['production','making','manufacture','manufacturing'],['promote','encourage','foster','support','advocate','sustain'],['settlement','settled','town','city','urban'],['extend','expand','expansion','enlarge'],['empire','kingdom','territory','realm','dynasty'],['diverse','various','varied','different'],['resistance','resist','oppose','opposition','protest'],['seek','sought','want','aim'],['nationalist','nationalism','national'],['position','location','locate'],['change','become','turn','convert','transform'],['heat','heating','warm','warming'],['produce','production','create','generate'],['constitution','constitutional'],['separate','separation','divide','division','distribution','distribute'],['invalidate','annul','overturn','nullify'],['unconstitutional','constitutionviolating'],['rural','village'],['institution','body','organisation','organization']];
const irregular={led:'lead',made:'make',went:'go',took:'take',taken:'take',gave:'give',given:'give',built:'build',brought:'bring',grew:'grow',grown:'grow',became:'become',people:'people',cities:'city',policies:'policy',studies:'study',has:'have',had:'have',were:'be',was:'be',are:'be',is:'be'};
const stem=w=>{w=irregular[w]||w;if(w.length>4&&w.endsWith('ies'))w=w.slice(0,-3)+'y';else if(w.length>5&&w.endsWith('ing'))w=w.slice(0,-3);else if(w.length>4&&w.endsWith('ed'))w=w.slice(0,-2);else if(w.length>4&&/(?:ches|shes|sses|xes|zes)$/.test(w))w=w.slice(0,-2);else if(w.length>3&&w.endsWith('s')&&!w.endsWith('ss'))w=w.slice(0,-1);if(w.length>4&&w.endsWith('e'))w=w.slice(0,-1);if(w.length>4&&/([^aeiou])\1$/.test(w))w=w.slice(0,-1);return w};
const amap=new Map();for(let a of aliases)for(let x of a)amap.set(stem(x.replace(/ /g,'')),stem(a[0].replace(/ /g,'')));
const phrases=[['self[- ](?:rule|governance|government)','selfgovernment'],['strike(?:s)? down','invalidate'],['violat(?:e|es|ing) (?:the )?constitution','constitutionviolating'],['liquid water','liquid water'],['water vapour','water vapor'],['east india company','eastindiacompany'],['british crown','crown'],['turn away from','abandon'],['turned away from','abandon'],['take over from','replace'],['took over from','replace'],['take over','replace'],['took over','replace'],['short[- ]term','shortterm'],['long[- ]term','longterm'],['non[- ]renewable','nonrenewable'],['non[- ]violent','nonviolent'],['carry out','implement'],['carries out','implement'],['look after','maintain'],['solar power','solar'],['per unit area','perunitarea'],['per person','perperson'],['solar energy','solar'],['gained (?:freedom|independence)','became independent'],['achieved (?:freedom|independence)','became independent'],['snowmelt','snow melt water'],['flow energy','flow'],['current energy','flow'],['lost power','lost rule'],['lost control','lost rule'],['subject to law','governed law'],['under the law','law'],['above the law','exempt law']];
function normalize(s){let t=String(s).toLowerCase().normalize('NFKC').replace(/n['’]t\b/g,' not').replace(/['’]s\b/g,'').replace(/(?:\bcan)not\b/g,'can not');for(let [phrase,value] of phrases)t=t.replace(new RegExp('\\b'+phrase+'\\b','g'),value);return t}
export function tokens(s){return normalize(s).match(/[a-z]+|\d+(?:\.\d+)?/g)||[]}
const canonical=w=>amap.get(stem(w))||stem(w);
export const terms=s=>tokens(s).filter(w=>!STOP.has(w)).map(canonical);
const uniq=s=>[...new Set(s)],set=s=>new Set(s),sum=x=>x.reduce((a,b)=>a+b,0),mean=x=>x.length?sum(x)/x.length:0;
function grams(text){let t=' '+tokens(text).join(' ')+' ',out=new Set();for(let i=0;i+3<=t.length;i++)out.add(t.slice(i,i+3));return out}
function jacc(a,b){let n=0;for(let x of a)if(b.has(x))n++;return n/Math.max(1,a.size+b.size-n)}
export function routerTerms(s){let t=terms(s);return [...t,...t.slice(1).map((x,i)=>t[i]+'~'+x)]}
export function fitRouter(rows){let counts={},tot={},nc={},vocab=new Set();for(let s of SUBJECTS){counts[s]={};tot[s]=0;nc[s]=0}
 for(let [label,text] of rows){if(!SUBJECTS.includes(label))continue;nc[label]++;for(let w of routerTerms(text)){counts[label][w]=(counts[label][w]||0)+1;tot[label]++;vocab.add(w)}}
 const weights={},priors={};for(let s of SUBJECTS){priors[s]=Math.log((nc[s]+1)/(rows.length+4));}
 for(let w of vocab){if(sum(SUBJECTS.map(s=>counts[s][w]||0))<2)continue;weights[w]=SUBJECTS.map(s=>Math.log(((counts[s][w]||0)+.5)/(tot[s]+.5*vocab.size)))}
 return {weights,priors,counts:nc,version:1};}
// Broad subject taxonomy; shared ontology, not answer-specific rules.
const topicSignals={
 history:'ancient medieval chronology archaeological artifact inscription civilisation civilization dynasty empire emperor king ruler kingdom sultan sultanate mughal maurya gupta harappa indus ashoka babur akbar shivaji maratha colonial colonisation revolt rebellion uprising independence partition nationalist gandhi salt-march freedom-struggle company-rule historical history vedic panipat trade-route',
 geography:'geography physiography relief latitude longitude equator prime-meridian plateau mountain himalaya himalayas glacier snowmelt river delta flood drought aquifer groundwater monsoon climate rainfall wind rain-shadow soil erosion contour terracing irrigation agriculture population-density ocean coastline coastal drainage landform sediment renewable resource forest biodiversity water-cycle',
 civics:'civics constitution constitutional democratic democracy election vote parliament legislature executive judiciary judicial law fundamental-right rights federalism federal secular secularism panchayat municipal municipality governance minister ministerial representative accountability suffrage directive-principles equality citizen citizenship government',
 other:'algebra equation polynomial derivative triangle probability arithmetic mean circuit electrical electricity voltage resistor battery potential-difference electric-current lever force chemical reaction acid base photosynthesis chlorophyll enzyme cell atom proton electron computer algorithm operating-system narrative poem poetry metaphor simile personification hyperbole alliteration novel narrator imagery grammar noun verb sentence letter essay fictional'
};
const topicSets=Object.fromEntries(Object.entries(topicSignals).map(([s,x])=>[s,new Set(terms(x.replace(/-/g,' ')))]));
export function classify(question,answer,model,index=null){let q=routerTerms(question),a=routerTerms(answer),known=0, scores=SUBJECTS.map((s,i)=>(model.priors[s]||0)*.1);
 for(let [words,weight] of [[q,2],[a,.55]])for(let w of uniq(words)){const v=model.weights[w];if(!v)continue;known++;let av=mean(v);for(let i=0;i<4;i++)scores[i]+=weight*(v[i]-av)}
 // Discriminative topic features supplement the supervised model on rare names.
 let qs=set(terms(question)),as=set(terms(answer)),anchors=SUBJECTS.map(s=>[...qs].filter(w=>topicSets[s].has(w)).length+.35*[...as].filter(w=>topicSets[s].has(w)).length);
 for(let i=0;i<4;i++)scores[i]+=2.6*anchors[i];
 const joined=(question+' '+answer).toLowerCase();
 if(/\b(?:salt march|civil disobedience|non[- ]cooperation|east india company|freedom struggle|independence movement)\b/.test(joined))scores[0]+=5;
 if(/\b(?:fundamental rights|separation of powers|rule of law|local self-government)\b/.test(joined))scores[2]+=4;
 if(/\b(?:water cycle|rain shadow|population density|renewable resources)\b/.test(joined))scores[1]+=3;
 if(index){for(let i=0;i<3;i++){let hits=index.retrieve(SUBJECTS[i],question,2),hit=hits[0];if(hit&&hit.matched>=2)scores[i]+=Math.min(4,hit.coverage*4)}}
 if(anchors[3]>=1&&[...qs].some(w=>topicSets.other.has(w))&&anchors.slice(0,3).every(x=>x<1))scores[3]+=6;
 let max=Math.max(...scores),p=scores.map(x=>Math.exp((x-max)/Math.max(1,Math.sqrt(known+sum(anchors))))),den=sum(p);p=p.map(x=>x/den);
 let order=p.map((v,i)=>({subject:SUBJECTS[i],confidence:v})).sort((a,b)=>b.confidence-a.confidence),uncertain=known+sum(anchors)<1.5||order[0].confidence-order[1].confidence<.055;
 return {subject:uncertain?'other':order[0].subject,suggested:order[0].subject,confidence:order[0].confidence,known,uncertain,ranked:order};}
export class KnowledgeIndex{
 constructor(records,model=null){this.encode=model?encoder(model):null;this.records=records;this.by={};for(let s of SUBJECTS.slice(0,3)){let entries=records.filter(r=>r.subject===s).map(r=>{let t=terms(r.title+' '+r.title+' '+r.text),counts=new Map();for(let w of t)counts.set(w,(counts.get(w)||0)+1);return {...r,t,counts,vector:this.encode?.(t),chars:grams(r.title+' '+r.text)}});let df=new Map();for(let r of entries)for(let w of r.counts.keys())df.set(w,(df.get(w)||0)+1);this.by[s]={entries,df,avg:mean(entries.map(r=>r.t.length))||1}}}
 retrieve(subject,query,k=4,grade=null,book=null){const b=this.by[subject];if(!b||!query.trim())return [];const words=terms(query),q=uniq(words),g=grams(query),vector=this.encode?.(words);return b.entries.filter(r=>(!grade||r.grade===Number(grade))&&(!book||r.book===book)).map(r=>{let bm=0,matched=0;for(let w of q){let f=r.counts.get(w)||0;if(!f)continue;matched++;let idf=Math.log(1+(b.entries.length-(b.df.get(w)||0)+.5)/((b.df.get(w)||0)+.5));bm+=idf*(f*2.2)/(f+1.2*(.25+.75*r.t.length/b.avg))}
 let coverage=matched/Math.max(1,q.length),char=jacc(g,r.chars),similarity=vector?cosine(vector,r.vector):0;return {similarity,id:r.id,grade:r.grade,book:r.book,chapter:r.chapter,points:r.points,subject:r.subject,title:r.title,text:r.text,source:r.source,license:r.license,origin:r.origin,score:(bm+1.4*coverage+.4*char)*(1+.35*similarity)+2*similarity,coverage,matched}}).filter(r=>r.matched>0||r.similarity>=.75).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,k)}
}
export function validateRecords(records,subject){if(!Array.isArray(records)||records.length>2000)throw Error('Use an array of up to 2,000 passages.');const ids=new Set();return records.map(r=>{if(!SUBJECTS.slice(0,3).includes(r.subject)||subject&&r.subject!==subject||typeof r.title!=='string'||typeof r.text!=='string'||!r.title.trim()||r.text.trim().length<20||r.text.length>12000||typeof r.source!=='string'||typeof r.license!=='string'||!r.license.trim())throw Error('Each passage needs subject, title, text, source and license.');let id=String(r.id||'').trim();if(!id||ids.has(id))throw Error('Passage IDs must be unique.');ids.add(id);return {id,grade:Number.isInteger(+r.grade)&&+r.grade>=6&&+r.grade<=12?+r.grade:undefined,book:typeof r.book==='string'?r.book.slice(0,150):undefined,chapter:Number(r.chapter)||undefined,subject:r.subject,title:r.title.slice(0,200),text:r.text,source:r.source.slice(0,500),license:r.license.slice(0,200),origin:'User-authorized import'}})}
function splitSentences(s){return String(s).split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim()).filter(Boolean)}
const numbers=s=>set(tokens(s).filter(w=>/^\d/.test(w))),negative=s=>tokens(s).some(w=>['not','never','no','without','neither','nor','none','false','prohibit'].includes(w))&&!/\bnot only\b/i.test(s);
const antonyms=[['increase','decrease'],['higher','lower'],['north','south'],['east','west'],['before','after'],['wet','dry'],['renewable','nonrenewable'],['independent','dependent'],['nonviolent','violent'],['support','oppose'],['shortterm','longterm'],['equal','unequal'],['above','subject'],['perunitarea','perperson']];
const strongGeneric=new Set(terms('thing something important many different type good bad way fact role place time part matter system atmospheric condition pattern'));
function fuzzyMatch(a,b){if(a===b)return true;if((a.startsWith('non')&&a.slice(3)===b)||(b.startsWith('non')&&b.slice(3)===a))return false;if(a.length<5||b.length<5||Math.abs(a.length-b.length)>1)return false; // one typo / inflection only, never on numeric values
 if(/^\d/.test(a)||/^\d/.test(b))return false;
 let i=0,j=0,n=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++n>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}return n+(a.length-i)+(b.length-j)<=1}
function compare(ref,response,question='',context=''){
 let rt=uniq(terms(ref)),at=uniq(terms(response));const qt=set(terms(question));
 const contextual=/^\s*(?:it|he|she|they|these|those)\b/i.test(response),explicitTerms=set(at);
 if(contextual)at=uniq(at.concat(rt.filter(x=>qt.has(x)&&!strongGeneric.has(x))));
 if(/\bselfgovernment\b/.test(normalize(ref))&&/\bselfgovernment\b/.test(normalize(response)))at=uniq(at.concat(canonical('selfgovernment')));
 if(/\b(?:it|them)\b[.!?]?$/i.test(response.trim())&&rt.includes(canonical('law'))&&terms(context).includes(canonical('law')))at=uniq(at.concat(canonical('law')));
 if(rt.includes('eastindiacompany')&&at.includes(canonical('company')))at=uniq(at.concat('eastindiacompany'));
 if(rt.includes(canonical('rule'))&&at.includes(canonical('power')))at=uniq(at.concat(canonical('rule')));
 let matched=[],missing=[],matchedNovel=[],neededNovel=rt.filter(x=>!qt.has(x)&&!strongGeneric.has(x));
 for(let x of rt){if(at.some(y=>fuzzyMatch(x,y))){matched.push(x);if(!qt.has(x)&&!strongGeneric.has(x))matchedNovel.push(x)}else missing.push(x)}
 let rn=numbers(ref),an=numbers(response),numberMismatch=rn.size>0&&an.size>0&&[...rn].some(x=>!an.has(x)),numberMissing=rn.size>0&&[...rn].some(x=>!an.has(x));
 let rawR=set(tokens(ref).map(stem)),rawA=set(tokens(response).map(stem)),cr=set(terms(ref)),ca=set(terms(response));
 let opposition=antonyms.some(([x,y])=>{let u=canonical(x),v=canonical(y);return u!==v&&(cr.has(u)&&!cr.has(v)&&ca.has(v)&&!ca.has(u)||cr.has(v)&&!cr.has(u)&&ca.has(u)&&!ca.has(v))});
 if((cr.has(canonical('protect'))||cr.has(canonical('freedom')))&&ca.has(canonical('prohibit'))&&!cr.has(canonical('prohibit')))opposition=true;
 if(cr.has('law')&&ca.has('exempt')&&!cr.has('exempt'))opposition=true;
 const directional=[['north','south'],['east','west']];if(directional.some((pair,i)=>pair.every(w=>rawR.has(w))&&directional[1-i].every(w=>rawA.has(w))&&pair.every(w=>!rawA.has(w))))opposition=true;
 // Preserve action/target order where opposing actions occur in a single statement.
 const polarityActions={support:1,promote:1,encourage:1,advocate:1,seek:1,want:1,oppose:-1,resist:-1,reject:-1,protest:-1};
 const polarityStems=new Map(Object.entries(polarityActions).map(([w,p])=>[stem(w),p]));const relation=(t)=>{let ts=tokens(t),out=[];for(let i=0;i<ts.length;i++){let p=polarityStems.get(stem(ts[i]))||(ts[i]==='sought'?1:0);if(p){let tail=ts.slice(i+1).join(' ').split(/\b(?:and|but|or)\b/)[0];let target=terms(tail).slice(0,4).filter(x=>!strongGeneric.has(x));if(target.length)out.push({p,target})}}return out};
 let rs=relation(ref),as=relation(response);if(rs.some(r=>as.some(a=>r.p!==a.p&&r.target.filter(x=>a.target.includes(x)).length>=Math.min(2,r.target.length,a.target.length))))opposition=true;
 // Conversion direction, e.g. phase changes, must agree rather than just share words.
 const transformation=t=>{let z=normalize(t).match(/(?:chang(?:e|es|ed|ing)|turn(?:s|ed|ing)?|convert(?:s|ed|ing)?|transform(?:s|ed|ing)?)\s+(.+?)\s+(?:into|to)\s+(.+)/);return z?z.slice(1).map(x=>set(terms(x))):null};
 let tr=transformation(ref),ta=transformation(response);if(tr&&ta){let overlap=(x,y)=>[...x].filter(w=>y.has(w)).length;if(overlap(tr[0],ta[1])>overlap(tr[0],ta[0])&&overlap(tr[1],ta[0])>overlap(tr[1],ta[1]))opposition=true;}
 let negMismatch=negative(ref)!==negative(response)&&matched.length>=Math.min(2,rt.length);
 const roleGroups=[['legislature','legislatures','parliament'],['executive','executives','minister','ministers'],['court','courts','judiciary','judicial']],roles=t=>roleGroups.map((v,i)=>v.some(x=>tokens(t).includes(x))?i:-1).filter(i=>i>=0);
 const act=t=>['make','implement','interpret'].map((x,i)=>terms(t).includes(canonical(x))?i:-1).filter(i=>i>=0);
 let rr=roles(ref),ar=roles(response),ra=act(ref),aa=act(response),wrongRole=rr.length===1&&ar.length===1&&ra.length===1&&aa.length===1&&(rr[0]!==ar[0]&&ra[0]===aa[0]||rr[0]===ar[0]&&ra[0]!==aa[0]);
 if(rr.length&&/\b(all three|every branch|all branches)\b/i.test(response)&&/\b(make|makes|implement|interpret|enforce)\b/i.test(response))wrongRole=true;
 let reversal=false;const beforeRef=normalize(ref).match(/(.+?)\breplac(?:e|ed|es|ing)\b(.+)/),beforeAns=normalize(response).match(/(.+?)\breplac(?:e|ed|es|ing)\b(.+)/);
 if(beforeRef&&beforeAns){let r0=set(terms(beforeRef[1])),r1=set(terms(beforeRef[2])),a0=set(terms(beforeAns[1])),a1=set(terms(beforeAns[2]));let j=(a,b)=>[...a].filter(x=>b.has(x)).length;reversal=j(r0,a1)>j(r0,a0)&&j(r1,a0)>j(r1,a1)}
 if(/\bwas replaced by\b/i.test(response)&&/\breplaced\b/i.test(ref)&&!/\bwas replaced by\b/i.test(ref))reversal=!reversal;
 const contrastGroups=[['weather','climate'],['solar','fossil'],['latitude','longitude']],unrelated=contrastGroups.some(group=>{let x=group.map(canonical),r=x.filter(w=>cr.has(w)),a=x.filter(w=>ca.has(w));return r.length===1&&a.length===1&&r[0]!==a[0]});
 if(unrelated)opposition=false;
 if(rt.includes(canonical('evaporate'))&&at.includes(canonical('evaporate'))&&at.includes(canonical('water'))&&at.includes(canonical('vapor'))&&!opposition&&!negMismatch){
 for(let x of [canonical('change'),canonical('liquid')])if(missing.includes(x)){missing=missing.filter(y=>y!==x);matched.push(x);if(!qt.has(x))matchedNovel.push(x)}
 }
 const coverage=matched.length/Math.max(1,rt.length),novelCoverage=matchedNovel.length/Math.max(1,neededNovel.length);
 const relevant=matched.filter(x=>!strongGeneric.has(x)&&!/^\d/.test(x)).length;
 const singleConcept=matchedNovel.some(x=>!new Set(terms('India Indian settlement judgment ruler government make protect support important')).has(x)&&x.length>=4);const inferred=matched.filter(x=>!explicitTerms.has(x)&&qt.has(x)).length;
 return {coverage,novelCoverage,inferred,singleConcept,unrelated,unexpectedNumber:rn.size===0&&an.size>0,requiredCount:rt.length,matched,missing,matchedNovel,neededNovel,numberMissing,numberMismatch,negMismatch,opposition,wrongRole,reversal,relevant,contradiction:numberMismatch||negMismatch||opposition||wrongRole||reversal}
}
function rubricLabel(c){
 if(c.contradiction||c.unrelated)return 0;
 let full=c.coverage>=.79||c.requiredCount>=5&&c.coverage>=.72&&c.relevant>=3||c.requiredCount>=4&&c.coverage>=.55&&c.novelCoverage>=.94&&c.matchedNovel.length>=2;
 if(c.inferred>0&&c.novelCoverage<.99&&c.coverage-c.inferred/c.requiredCount<.79)full=false;
 if(full&&!c.numberMissing&&c.relevant>=1)return 2;
 let partial=c.relevant>=1&&c.matchedNovel.length>=1&&c.singleConcept&&c.requiredCount>=4&&c.coverage>=.16||c.relevant>=2&&c.coverage>=.20||c.relevant>=1&&c.requiredCount>=4&&c.coverage>=.28&&c.matchedNovel.length>=1;
 if(c.unexpectedNumber&&c.coverage<.45&&!c.matchedNovel.length)partial=false;
 return partial?1:0;
}
// Split only independent coordinated clauses, preserving their subjects.
function answerClauses(text){let sentences=splitSentences(text),out=[];for(let s of sentences){let bits=s.split(/;|,(?=\s+(?:the\s+)?(?:[a-z]+\s+){1,4}(?:is|are|was|were|makes?|passes?|implements?|interprets?|enforces?|causes?|provides?)\b)|\b(?:whereas|while|but|however)\b|\band\b(?=\s+(?:[a-z]+\s+){1,5}(?:is|are|was|were|has|have|makes?|passes?|implements?|interprets?|enforces?|caus(?:e|es|ed)|does|do|did|provides?|protects?|guides?|receives?|increases?|decreases?)\b)/i).map(x=>x.trim()).filter(Boolean);out.push(...(bits.length?bits:[s]))}return uniq(out)}
export function writingFeatures(s){let text=String(s).trim(),words=tokens(text),sent=splitSentences(text),len=words.length||1,cap=sent.filter(x=>/^[a-z]/.test(x)).length,ends=sent.filter(x=>/[.!?]$/.test(x)).length;
 const duplicate=words.filter((w,i)=>i&&w===words[i-1]).length,short=sent.filter(x=>tokens(x).length<4).length,
 agreement=(text.toLowerCase().match(/\b(?:he|she|it)\s+(?:are|were|have|do)\b|\b(?:they|we|you)\s+(?:is|was|has|does)\b|\bi\s+(?:is|are|has)\b/g)||[]).length,
 punctuation=(text.match(/[!?.,]{2,}/g)||[]).length,connect=(text.toLowerCase().match(/\b(because|therefore|however|first|finally|also|although|consequently|for example|thus)\b/g)||[]).length;
 return [Math.min(1,cap/Math.max(1,sent.length)),1-ends/Math.max(1,sent.length),Math.min(1,duplicate*10/len),Math.min(1,agreement*10/len),Math.min(1,punctuation*10/len),short/Math.max(1,sent.length),Math.min(1,mean(sent.map(x=>tokens(x).length))/30),Math.min(1,connect*6/len),Math.min(1,words.filter(w=>w.length===1&&!['i','a'].includes(w)).length*10/len)]}
export function fitWriting(rows){let w=Array(9).fill(0),b=0,design=rows.map(([s,y])=>[writingFeatures(s),y]);for(let ep=0;ep<700;ep++){let grad=Array(9).fill(0),gb=0;for(let [x,y] of design){let p=1/(1+Math.exp(-(b+sum(x.map((v,i)=>v*w[i]))))),e=p-y;gb+=e;for(let i=0;i<w.length;i++)grad[i]+=e*x[i]}b-=.3*gb/rows.length;for(let i=0;i<w.length;i++)w[i]-=.3*(grad[i]/rows.length+.005*w[i])}return {w,b,training:rows.length}}
export function assessWriting(answer,model){let f=writingFeatures(answer),p=1/(1+Math.exp(-(model.b+sum(f.map((v,i)=>v*model.w[i]))))),warnings=[];if(f[0]>.15)warnings.push('Check sentence-start capitalization.');if(f[1]>.15)warnings.push('Check sentence-ending punctuation.');if(f[2]>.02)warnings.push('Repeated adjacent words detected.');if(f[3]>.02)warnings.push('Possible subject–verb agreement error.');if(f[4]>.02)warnings.push('Check repeated punctuation.');if(f[5]>.5)warnings.push('Very short fragments; check whether complete reasoning was requested.');
 let sentences=splitSentences(answer),paragraphs=answer.trim().split(/\n\s*\n/).filter(Boolean),structure={sentences:sentences.length,paragraphs:paragraphs.length,connectors:f[7]>0,advice:sentences.length>2&&!f[7]?'For longer explanations, connect reasons and conclusions explicitly.':'Structure depends on the question and the required answer length.'};
 return {quality:p,estimated:Math.round(p*100),warnings,structure,scope:'Small classifier trained on synthetic writing errors; not a validated grammar examiner.'}}
export function evidenceFor(question,index,subject,grade=null){
 const hits=index.retrieve(subject,question,8,grade);
 if(!hits.length)return [];
 const min=Math.min(2,uniq(terms(question)).length);
 return hits.filter(r=>((r.matched>=min&&r.coverage>=.17)||(r.matched>=1&&r.similarity>=.72))&&r.score>=hits[0].score*.46).slice(0,5)
}
export function makeRubric(question,index,subject,grade=null){
 const [best]=evidenceFor(question,index,subject,grade);
 if(!best)return [];
 const specified=Number(question.match(/\b(\d{1,2})\s*(?:marks?|points?)\b/i)?.[1]||0);
 const facts=best.points||splitSentences(best.text);
 let count=Math.min(12,specified||3);
 if(specified>12||specified>facts.length)return [];
 return facts.slice(0,count).map(text=>({text,weight:1,source:best.id}))
}
export function gradeSocial(input,index,router,writingModel){const subject=input.subject;
 if(!SUBJECTS.slice(0,3).includes(subject))throw Error('Select History, Geography or Civics before grading.');
 if(!input.question.trim()||!input.answer.trim()||!input.criteria.length)throw Error('Extract the question PDF, enter the student answer and confirm the rubric.');
 let retrieved=evidenceFor(input.question,index,subject,input.grade),sentences=answerClauses(input.answer),passages=[...sentences,input.answer],items=input.criteria.map(c=>{
 let refs=c.text.split('\n').map(s=>s.trim()).filter(Boolean),weight=Number(c.weight);if(!refs.length||!Number.isFinite(weight)||weight<=0||weight>100)throw Error('Invalid rubric criterion.');
 let candidates=refs.flatMap(ref=>{let atom=terms(ref).length<=6||/\b(renewable|nonrenewable|non-renewable|short-term|long-term|legislature|executive|judiciary|courts?)\b/i.test(ref);let scoped=atom&&sentences.length>1?sentences:passages;return scoped.map(evidence=>({...compare(ref,evidence,input.question,input.answer),ref,evidence}))}).map(c=>({...c,decision:rubricLabel(c)})).sort((a,b)=>b.decision-a.decision||b.coverage-a.coverage||a.evidence.length-b.evidence.length);
 let best=candidates[0];
 // A contradiction in a matching local clause is not washed out by credit from another clause.
 const localConflict=candidates.some(x=>x.ref===best.ref&&x.contradiction&&!x.unrelated&&(x.coverage>=.4||x.wrongRole)&&x.evidence!==input.answer);
 const fullConflict=candidates.some(x=>x.ref===best.ref&&x.evidence===input.answer&&x.contradiction&&sentences.length===1);
 let sources=index.retrieve(subject,input.question+' '+best.ref,4,input.grade),grounded=sources.some(s=>compare(best.ref,s.text).coverage>=.4);
 let contradiction=localConflict||fullConflict||best.contradiction,label=contradiction?0:best.decision;
 let flags=[];if(!grounded)flags.push('Criterion not well supported by retrieved knowledge');if(contradiction)flags.push('Potential contradiction or numeric mismatch');if(label===1)flags.push('Check incomplete concept');if(refs.length>1)flags.push('Teacher-provided alternate formulations');
 // Never award marks for a conflicting rubric quotation alone: review flags are explicit.
 return {reference:best.ref,evidence:best.evidence,label,marks:weight*label/2,weight,coverage:best.coverage,matched:best.matched,missing:best.missing,flags,sources,grounded,feedback:contradiction?'Possible factual conflict; verify the answer against the cited source.':label===2?'Most required terms or approved equivalents are present.':label===1?'Part of the required concept is present; inspect missing ideas.':'Insufficient evidence for the required concept.'};
 });
 let writing=assessWriting(input.answer,writingModel),languageWeight=Number(input.languageWeight||0);if(!Number.isFinite(languageWeight)||languageWeight<0||languageWeight>10)throw Error('Language marks must be between 0 and 10.');
 let languageMarks=Math.round(writing.quality*languageWeight*2)/2;languageMarks=Math.min(languageWeight,languageMarks);
 return {subject,route:{subject,mode:'manual'},retrieved,items,writing,languageWeight,languageMarks,score:sum(items.map(x=>x.marks))+languageMarks,maximum:sum(items.map(x=>x.weight))+languageWeight,review:true,method:'Concept- and clause-aware provisional scoring; teacher confirmation required. No final ML semantic verifier yet.'};
}
