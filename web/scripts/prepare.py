"""Train-only distillation of the archived Potion answer vectors into hashed text features."""
import json,base64,subprocess,os
from pathlib import Path
import pyarrow.parquet as pq
import numpy as np
from scipy.sparse import csr_matrix
from sklearn.decomposition import PCA
from sklearn.linear_model import Ridge
from collections import Counter
ROOT=Path(__file__).resolve().parents[2]; W=ROOT/'web'; TMP=W/'work'; TMP.mkdir(exist_ok=True)
rows=pq.read_table(ROOT/'cache/train.parquet').to_pylist()
train=[[z['question'],z['reference_answer'],z['student_answer'],{0:2,2:1}.get(z['label'],0)] for z in rows]
(TMP/'train.json').write_text(json.dumps(train))
subprocess.run(['node',str(W/'scripts/sparse.mjs')],check=True)
raw=json.loads((TMP/'sparse.json').read_text()); rr=[];cc=[];vv=[]
for i,row in enumerate(raw['sparse']):
 for j,v in row:rr.append(i);cc.append(j);vv.append(v)
X=csr_matrix((vv,(rr,cc)),shape=(len(train),4096))
A=np.load(ROOT/'assets/train.npz')['A']; assert len(A)==len(train)
Z=PCA(n_components=64,random_state=21).fit_transform(A)
m=Ridge(alpha=0.65,solver='lsqr',fit_intercept=False).fit(X,Z)
weights=m.coef_.T
scale=np.maximum(np.max(abs(weights),axis=0)/127,1e-9)
q=np.clip(np.round(weights/scale),-127,127).astype(np.int8)
idf={k:float(np.log((len(train)+1)/(n+1))+1) for k,n in raw['df'].items() if n>=2}
(W/'public/semantic.json').write_text(json.dumps(dict(dim=64,weights=base64.b64encode(q.tobytes()).decode(),scale=scale.tolist(),idf=idf),separators=(',',':')))
(W/'public/bank.json').write_text(json.dumps(train,separators=(',',':')))
print('Semantic student fit',X.shape,'compressed',q.nbytes,flush=True)
# No test labels are written to the feature inputs.
for split in ['test-ua','test-uq','test-ud']:
 z=pq.read_table(ROOT/'cache'/f'{split}.parquet',columns=['id','question','reference_answer','student_answer']).to_pylist()
 (TMP/f'{split}.json').write_text(json.dumps([[x['question'],x['reference_answer'],x['student_answer'],x['id']] for x in z]))
