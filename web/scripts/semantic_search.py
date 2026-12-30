"""Build a local SQLite vector index and its portable browser projection."""
import argparse, base64, json, math, sqlite3, subprocess
from collections import Counter
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / 'public/knowledge'
MODEL = BANK / 'lsa.json'
DB = ROOT / 'work/search.sqlite'
SUBJECTS = ['history','geography','civics']

def tokenize(strings):
    # Share the app's concept aliases and stemming exactly.
    code = """import {terms} from './public/social-engine.mjs';
    import fs from 'node:fs';
    console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(terms)));"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',code],
                      cwd=ROOT,input=json.dumps(strings).encode()))

def encode(words, model):
    vector = [0.] * model['size']
    for term, count in Counter(words).items():
        if term not in model['terms']:
            continue
        weight, data = model['terms'][term]
        factor = (1 + math.log(count)) * weight
        for i, x in enumerate(base64.b64decode(data)):
            vector[i] += (x - 128) * factor
    norm = math.sqrt(sum(x*x for x in vector)) or 1
    return [x/norm for x in vector]

def build():
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.decomposition import TruncatedSVD
    import numpy as np
    rows = [r for name in SUBJECTS+['chapters'] for r in json.loads((BANK/(name+'.json')).read_text())]
    docs = tokenize([r['title']+' '+r['title']+' '+r['text'] for r in rows])
    tf = TfidfVectorizer(analyzer=lambda x:x,sublinear_tf=True,min_df=2)
    matrix = tf.fit_transform(docs)
    svd = TruncatedSVD(n_components=48,random_state=42,n_iter=10).fit(matrix)
    model = {'size':48,'terms':{}}
    for term, i in sorted(tf.vocabulary_.items()):
        column = svd.components_[:,i]
        scale = max(abs(column))/127 or 1
        data = (np.rint(column/scale)+128).astype('uint8').tobytes()
        model['terms'][term] = [round(float(tf.idf_[i]*scale),10),base64.b64encode(data).decode()]
    MODEL.write_text(json.dumps(model,separators=(',',':')))
    DB.parent.mkdir(exist_ok=True)
    with sqlite3.connect(DB) as conn:
        conn.execute('DROP TABLE IF EXISTS passages')
        conn.execute('CREATE TABLE passages(id TEXT PRIMARY KEY,subject TEXT,grade INTEGER,title TEXT,body TEXT,vector TEXT)')
        conn.execute('CREATE INDEX scope ON passages(subject,grade)')
        conn.executemany('INSERT INTO passages VALUES(?,?,?,?,?,?)',[
            (r['id'],r['subject'],r.get('grade'),r['title'],r['text'],json.dumps(encode(d,model)))
            for r,d in zip(rows,docs)])
    print(len(rows),'passages,',len(model['terms']),'concepts')

def search(query,subject,grade=None):
    model=json.loads(MODEL.read_text())
    q=encode(tokenize([query])[0],model)
    def similarity(vector):
        return sum(a*b for a,b in zip(q,json.loads(vector)))
    with sqlite3.connect(DB.as_uri()+'?mode=ro',uri=True) as conn:
        conn.create_function('similarity',1,similarity)
        return conn.execute('''SELECT id,title,body,similarity(vector) AS score FROM passages
            WHERE subject=? AND (? IS NULL OR grade=?) AND similarity(vector)>=0.35
            ORDER BY score DESC,id LIMIT 5''',(subject,grade,grade)).fetchall()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--build',action='store_true')
    parser.add_argument('--subject',choices=SUBJECTS)
    parser.add_argument('--grade',type=int)
    parser.add_argument('--query')
    args=parser.parse_args()
    if args.build: build()
    if args.query:
        if not args.subject: parser.error('Choose --subject')
        print(json.dumps(search(args.query,args.subject,args.grade),indent=2))
