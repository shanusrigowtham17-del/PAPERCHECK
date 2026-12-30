import fs from 'node:fs';
import path from 'node:path';
const out='public/vendor/pdfjs',src='node_modules/pdfjs-dist';
fs.mkdirSync(out,{recursive:true});
for(const f of ['pdf.min.mjs','pdf.worker.min.mjs'])fs.copyFileSync(path.join(src,'build',f),path.join(out,f));
for(const f of ['cmaps','standard_fonts','wasm'])if(fs.existsSync(path.join(src,f)))fs.cpSync(path.join(src,f),path.join(out,f),{recursive:true});
fs.copyFileSync(path.join(src,'LICENSE'),path.join(out,'LICENSE'));
