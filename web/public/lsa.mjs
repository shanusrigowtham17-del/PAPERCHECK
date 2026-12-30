// Portable projection of the Python-trained latent semantic analysis model.
export function encoder(model){
 const vocab=new Map(Object.entries(model.terms).map(([term,[weight,data]])=>
  [term,Float64Array.from(atob(data),ch=>(ch.charCodeAt(0)-128)*weight)]));
 return words=>{
  const counts=new Map(),out=new Float64Array(model.size);
  for(const word of words)if(vocab.has(word))counts.set(word,(counts.get(word)||0)+1);
  for(const [word,count] of counts){
   const v=vocab.get(word),weight=1+Math.log(count);
   for(let i=0;i<v.length;i++)out[i]+=v[i]*weight;
  }
  const norm=Math.hypot(...out)||1;
  return out.map(x=>x/norm);
 };
}
export function cosine(a,b){
 let dot=0;
 for(let i=0;i<a.length;i++)dot+=a[i]*b[i];
 return Math.max(0,Math.min(1,dot));
}
