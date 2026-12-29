"""Local enhanced single-reference grading. Requires original pinned DeBERTa model."""
import json,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2];sys.path.insert(0,str(R))
from neural import infer
from engine import Grader
from evidence import decide
import numpy as np
z=json.load(sys.stdin);z['nli']=infer('nli',[(z['answer'],z['reference'])])[0].tolist()
p=subprocess.run(['node',str(Path(__file__).with_name('grade-local.mjs'))],input=json.dumps(z),text=True,check=True,capture_output=True)
out=json.loads(p.stdout)
if '--blend' in sys.argv:
 old=Grader();v,_=old.raw(z['question'],z['reference'],z['answer'],np.array(z['nli']));prob=(old.models.predict([v])[0]+np.array(out['probabilities']))/2
 label=decide(prob,np.array(z['nli']));out.update(label=label,probabilities=prob.tolist(),confidence=float(prob[label]),review=True)
print(json.dumps(out))
