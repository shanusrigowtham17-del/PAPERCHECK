import fs from 'node:fs';import {sparse,norm} from '../public/engine.mjs';
const rows=JSON.parse(fs.readFileSync(new URL('../work/train.json',import.meta.url))),df={};
for(const [q,r,a] of rows)for(const w of new Set(norm(a+' '+r).split(' ')))df[w]=(df[w]||0)+1;
fs.writeFileSync(new URL('../work/sparse.json',import.meta.url),JSON.stringify({sparse:rows.map(r=>sparse(r[2])),df}));
