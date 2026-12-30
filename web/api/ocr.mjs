// Free OCR.space handwriting engine; no paid endpoint or automatic retry.
const MAX_BYTES=1_000_000;
const LIMIT=Math.ceil(MAX_BYTES*4/3)+1024;
export async function readHandwriting(body,{fetcher=globalThis.fetch,key=process.env.OCR_SPACE_API_KEY||'helloworld'}={}){
 if(!body||typeof body.image!=='string'||body.image.length>LIMIT)throw Object.assign(new Error('Select a JPEG or PNG smaller than 1 MB.'),{status:400});
 const m=body.image.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!m)throw Object.assign(new Error('Invalid image. Use JPEG or PNG.'),{status:400});
 const bytes=Buffer.from(m[2],'base64');
 if(!bytes.length||bytes.length>MAX_BYTES||m[1]==='jpeg'&&!(bytes[0]===255&&bytes[1]===216)||m[1]==='png'&&!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Object.assign(new Error('Invalid image or file exceeds the free API limit.'),{status:400});
 const form=new FormData();form.append('file',new Blob([bytes],{type:'image/'+m[1]}),m[1]==='jpeg'?'answer.jpg':'answer.png');form.append('OCREngine','3');form.append('isOverlayRequired','false');form.append('isCreateSearchablePdf','false');
 let response;
 try{response=await fetcher('https://api.ocr.space/parse/image',{method:'POST',headers:{apikey:key},body:form,signal:AbortSignal.timeout(50000)})}catch{throw Object.assign(new Error('Handwriting service unavailable or timed out. Try later or enter the transcript manually.'),{status:503})}
 if(response.status===429)throw Object.assign(new Error('Free OCR quota temporarily exhausted. Try later or ask the administrator to configure a personal free OCR.space key.'),{status:429});
 if(response.status===401||response.status===403)throw Object.assign(new Error('OCR key rejected. Administrator must configure a valid free key.'),{status:503});
 if(!response.ok)throw Object.assign(new Error('Handwriting service returned an error. Try later or enter the transcript manually.'),{status:502});
 let data;try{data=await response.json()}catch{throw Object.assign(new Error('Invalid response from handwriting service.'),{status:502})}
 if(data.IsErroredOnProcessing||Number(data.OCRExitCode)!==1){const msg=String(data.ErrorMessage||data.ErrorDetails||'');throw Object.assign(new Error(/limit|quota|E584/i.test(msg)?'Free OCR quota temporarily exhausted.':'OCR could not read the image. Use a clearer image or manually transcribe it.'),{status:/limit|quota|E584/i.test(msg)?429:422})}
 const text=(data.ParsedResults||[]).map(p=>p.ParsedText||'').join('\n').trim();
 if(!text)throw Object.assign(new Error('No text recognized. Rotate the photo or use a clearer image.'),{status:422});
 return {text:text.slice(0,10000),provider:'OCR.space Engine 3',keyMode:key==='helloworld'?'shared-demo':'configured',reviewRequired:true};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Use POST.'})}
 if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'Use this service from PAPERCHECK.'});
 const size=Number(req.headers['content-length']||0);if(size>LIMIT)return res.status(413).json({error:'Image too large.'});
 try{let body=req.body;if(typeof body==='string')body=JSON.parse(body);let result=await readHandwriting(body);return res.status(200).json(result)}
 catch(e){return res.status(e.status||400).json({error:e.status?e.message:'Invalid request.'})}
}
