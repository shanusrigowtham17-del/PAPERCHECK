"""Run every published test input through the shared inference and then join human labels."""
import json,csv,hashlib,subprocess,sys
from pathlib import Path
import numpy as np
import pyarrow.parquet as pq
from sklearn.metrics import f1_score,confusion_matrix,cohen_kappa_score
W=Path(__file__).resolve().parents[1]; R=W.parent; T=W/'work'
S={'test-ua':540,'test-uq':733,'test-ud':4562}
def stats(rows):
 y=np.array([z['human'] for z in rows]);p=np.array([z['prediction'] for z in rows]);keep=np.array([not z['review'] for z in rows]);exact=y==p
 return dict(n=len(y),matches=int(exact.sum()),accuracy=float(exact.mean()),macro_f1=float(f1_score(y,p,labels=[0,1,2],average='macro')),mae=float(abs(y-p).mean()),qwk=float(cohen_kappa_score(y,p,weights='quadratic')),confusion=confusion_matrix(y,p,labels=[0,1,2]).tolist(),accepted=int(keep.sum()),coverage=float(keep.mean()),accepted_accuracy=float(exact[keep].mean()) if keep.any() else None,clean_n=int(sum(not z['overlap'] for z in rows)),clean_accuracy=float(np.mean([z['human']==z['prediction'] for z in rows if not z['overlap']])))
def run(enhanced=False):
 if enhanced:
  for s in S:
   rows=json.loads((T/(s+'.json')).read_text());cache=dict(map(json.loads,(R/'cache'/('nli-'+s+'.jsonl')).read_text().splitlines()))
   (T/(s+'-nli.json')).write_text(json.dumps([cache[hashlib.sha256(json.dumps([a,r]).encode()).hexdigest()] for q,r,a,i in rows]))
 subprocess.run(['node',str(W/'scripts/predict.mjs')]+(['--nli'] if enhanced else []),check=True)
 scored=[]
 old={(z['split'],z['response_id']):z for z in csv.DictReader((R/'predictions.csv').open())}
 for s,n in S.items():
  rows=json.loads((T/(s+('-nli' if enhanced else '')+'-predictions.json')).read_text())
  assert len(rows)==n and len({z['id'] for z in rows})==n
  labels={z['id']:{0:2,2:1}.get(z['label'],0) for z in pq.read_table(R/'cache'/f'{s}.parquet',columns=['id','label']).to_pylist()}
  for z in rows:
   b=old[s,z['id']]
   scored.append(dict(split=s,response_id=z['id'],prediction=z['prediction'],human=labels[z['id']],baseline=int(b['prediction']),overlap=int(b['overlap']),p_incorrect=z['p'][0],p_partial=z['p'][1],p_correct=z['p'][2],confidence=z['confidence'],review=int(z['review'])))
 assert len(scored)==5835
 with (W/'public'/('predictions-nli.csv' if enhanced else 'predictions.csv')).open('w',newline='') as f:
  writer=csv.DictWriter(f,fieldnames=list(scored[0]));writer.writeheader();writer.writerows(scored)
 metrics={s:stats([z for z in scored if z['split']==s]) for s in S};metrics['pooled']=stats(scored)
 print('Local NLI' if enhanced else 'Web',json.dumps(metrics['pooled']),flush=True)
 return metrics
if __name__=='__main__':
 out={'baseline':json.loads((R/'results.json').read_text()),'portable':run()}
 if (W/'model-nli.json').exists():
  out['enhanced']=run(True)
  # Fixed equal-weight blend, not fitted to test labels. The v2 probabilities are
  # archived inference outputs, not newly regenerated (the weights are absent here).
  local=list(csv.DictReader((W/'public/predictions-nli.csv').open()))
  prior={(z['split'],z['response_id']):z for z in csv.DictReader((R/'predictions.csv').open())}
  combined=[]
  for z in local:
   b=prior[z['split'],z['response_id']]
   p=[(float(z[k])+float(b[k]))/2 for k in ['p_incorrect','p_partial','p_correct']]
   label=int(np.argmax(p))
   if float(b['contradiction'])>.985 and p[1]<.38:label=0
   combined.append(dict(split=z['split'],response_id=z['response_id'],prediction=label,human=int(z['human']),baseline=int(z['baseline']),overlap=int(z['overlap']),p_incorrect=p[0],p_partial=p[1],p_correct=p[2],confidence=p[label],review=1))
  with (W/'public/predictions-blend.csv').open('w',newline='') as f:
   w=csv.DictWriter(f,fieldnames=list(combined[0]));w.writeheader();w.writerows(combined)
  out['blend']={s:stats([z for z in combined if z['split']==s]) for s in S};out['blend']['pooled']=stats(combined)
  print('Archived-probability blend',out['blend']['pooled'],flush=True)
 (W/'public/metrics.json').write_text(json.dumps(out,indent=2))
