"""Import authorized PDF or UTF-8 text chapters into subject-specific JSON."""
import argparse,hashlib,json,subprocess
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('file',type=Path);p.add_argument('--subject',required=True,choices=['history','geography','civics']);p.add_argument('--title',required=True);p.add_argument('--source',required=True);p.add_argument('--license',required=True);p.add_argument('--authorized',action='store_true');p.add_argument('--output',type=Path,required=True);a=p.parse_args()
if not a.authorized:p.error('Only process material you have permission to use.')
if a.file.suffix.lower()=='.pdf':
 text=subprocess.run(['pdftotext','-layout',str(a.file),'-'],check=True,capture_output=True,text=True).stdout
 pages=text.split('\f')
else:pages=[a.file.read_text(encoding='utf-8')]
rows=[]
for n,pg in enumerate(pages,1):
 words=pg.split()
 for i in range(0,len(words),100):
  text=' '.join(words[i:i+125])
  if len(text)<20:continue
  ident=hashlib.sha256((a.subject+'|'+a.source+'|'+str(n)+'|'+str(i)+'|'+text).encode()).hexdigest()[:20]
  rows.append(dict(id='import-'+ident,subject=a.subject,title=f'{a.title} · page {n}',source=a.source+' (page '+str(n)+')',license=a.license,text=text))
if not rows:raise SystemExit('No extractable text; scanned PDFs require OCR, deferred to phase 2.')
a.output.write_text(json.dumps(rows,indent=2,ensure_ascii=False));print('Passages:',len(rows))
