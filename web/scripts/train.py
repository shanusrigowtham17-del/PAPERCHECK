"""Fit tree models on the original train split only; select mixture on group-held-out training questions."""
import json,os,hashlib,sys
from pathlib import Path
import numpy as np
from sklearn.ensemble import ExtraTreesClassifier,HistGradientBoostingClassifier
from sklearn.model_selection import GroupKFold
from sklearn.metrics import accuracy_score
W=Path(__file__).resolve().parents[1]; TMP=W/'work'
rows=json.loads((TMP/'train.json').read_text())
X=np.array(json.loads((TMP/'train-features.json').read_text()),dtype=np.float32)
enhanced='--nli' in sys.argv
if enhanced:
 cache=dict(map(json.loads,(W.parent/'cache/nli-v2.jsonl').read_text().splitlines()))
 def nli(a,r):
  c,e,n=cache[hashlib.sha256(json.dumps([a,r]).encode()).hexdigest()]
  return [c,e,n,e-c,np.log((e+1e-6)/(c+1e-6))]
 X=np.column_stack([np.array([nli(a,r) for q,r,a,l in rows]),X])
Y=np.array([r[3] for r in rows]); groups=np.array([r[0] for r in rows])
U=X.copy();U[:,-18:]=-1
def fit(idx):
 x=np.vstack([X[idx],U[idx]]);y=np.tile(Y[idx],2)
 return (HistGradientBoostingClassifier(max_iter=160, max_leaf_nodes=15,min_samples_leaf=22,l2_regularization=4,learning_rate=.06,random_state=9,early_stopping=False).fit(x,y),
 ExtraTreesClassifier(n_estimators=100,min_samples_leaf=5,max_features=.6,max_depth=15,random_state=13,n_jobs=4).fit(x,y))
pred_h=np.zeros((len(Y),3));pred_f=pred_h.copy()
for tr,va in GroupKFold(4).split(X,Y,groups):
 h,f=fit(tr);pred_h[va]=h.predict_proba(U[va]);pred_f[va]=f.predict_proba(U[va]);print('Group validation',len(va),accuracy_score(Y[va],pred_h[va].argmax(1)),flush=True)
candidates=[.2,.4,.6,.8,1.]
mix=max(candidates,key=lambda m:accuracy_score(Y,(m*pred_h+(1-m)*pred_f).argmax(1)))
p=mix*pred_h+(1-mix)*pred_f;ok=p.argmax(1)==Y
threshold=.99
for t in np.arange(.65,1,.01):
 keep=(p.max(1)>=t)&(p.argmax(1)!=1)
 if keep.sum()>=30 and ok[keep].mean()>=.95:threshold=float(round(t,2));break
keep=(p.max(1)>=threshold)&(p.argmax(1)!=1)
print('Selected mixture',mix,'group OOF',ok.mean(),'threshold',threshold,'coverage',keep.mean(),'accepted exact',ok[keep].mean() if keep.any() else None,flush=True)
h,f=fit(np.arange(len(Y)))
def boost(t):
 nodes=t.nodes
 return [[-1 if n['is_leaf'] else int(n['feature_idx']),round(float(n['num_threshold']),8),int(n['left']),int(n['right']),round(float(n['value']),9)] for n in nodes]
def tree(e):
 t=e.tree_; v=t.value[:,0,:]; v=v/v.sum(axis=1,keepdims=True)
 return [[int(t.feature[i]),round(float(t.threshold[i]),8),int(t.children_left[i]),int(t.children_right[i]),*[round(float(z),8) for z in v[i]]] for i in range(t.node_count)]
model=dict(bias=h._baseline_prediction.ravel().tolist(),boost=[boost(t) for group in h._predictors for t in group],forest=[tree(e) for e in f.estimators_],mix=mix,threshold=threshold)
(W/('model-nli.json' if enhanced else 'public/model.json')).write_text(json.dumps(model,separators=(',',':')))
(W/('development-nli.json' if enhanced else 'public/development.json')).write_text(json.dumps(dict(train=len(Y),group_oof_accuracy=float(ok.mean()),threshold=threshold,group_oof_coverage=float(keep.mean()),group_oof_accepted_accuracy=float(ok[keep].mean()) if keep.any() else None,mix=mix),indent=2))
print('Exported model',flush=True)
