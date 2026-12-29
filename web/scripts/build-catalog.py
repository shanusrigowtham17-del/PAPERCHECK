from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
rows=[]
for line in (root/'fixtures/chapters.txt').read_text().splitlines():
 if line.startswith('@'):
  grade,book=line[1:].split(' ',1)
  chapter=0
  continue
 chapter+=1
 s={'g':'geography','h':'history','c':'civics'}[line[0]]
 topic,text=line[2:].split('|')
 if topic in ['Work and social value','Economic activities and place','Barter and money','Markets and networks','Banking and finance','Factors of production','Scarcity and choice','Market prices','Personal finance','Enterprise and startups']:continue
 rows.append(dict(id=f"pc-{grade}-{book.lower().replace(' ','-')}-{chapter}",subject=s,grade=int(grade),book=book,chapter=chapter,title=topic,text=text,license="Original PAPERCHECK study notes",source=f"Class {grade} · {book} · Ch {chapter}",origin="Curriculum topic summary"))
base=next(r for r in rows if r['grade']==10 and r['subject']=='history')
for i,(topic,lines) in enumerate([
("French Revolution and collective identity among the French people",[
"The ideas of la patrie and le citoyen emphasized equal rights and a united national community.",
"A new French tricolour flag replaced the royal standard.",
"Citizens elected the Estates General, which became the National Assembly.",
"National hymns, oaths and commemoration of martyrs promoted collective identity.",
"A central administration introduced uniform laws for citizens.",
"Internal customs barriers were abolished and weights and measures standardised.",
"Parisian French was promoted as a common national language."]),
("Napoleon and civil reforms",["The Civil Code of 1804 removed inherited legal privileges.","The code established equality before the law and protected private property.","In conquered territories French administrators simplified administrative divisions.","Feudal dues and guild restrictions were removed in many areas.","Taxation, censorship and conscription generated resentment."]),
("German unification",["Prussia led the unification of Germany.","Otto von Bismarck used the Prussian army and bureaucracy to pursue unity.","Wars against Denmark, Austria and France advanced Prussian leadership.","German princes proclaimed William I emperor at Versailles in 1871."]),
("Italian unification",["Mazzini organised Young Italy to promote a united republic.","Cavour secured French assistance against Austria.","Garibaldi and his volunteers took control of southern territories.","Victor Emmanuel II became king of Italy in 1861."]),
("Congress of Vienna and conservative restoration",["Metternich hosted the Vienna settlement of 1815.","The Bourbon monarchy returned to France.","Neighbouring states were strengthened to contain French expansion.","The settlement sought to restore a balance of power."]),
("Balkan nationalism",["Declining Ottoman authority opened space for independence movements.","Nationalist groups asserted rival territorial claims using competing accounts of history.","European powers competed for influence in the Balkans."])
]):
 rows.append(dict(base,id=base['id']+'-s'+str(i+1),title=base['title']+' · '+topic,text=' '.join(lines),points=lines,source=base['source']+f' · Topic {i+1}'))
assert len({r['id'] for r in rows})==len(rows)
(root/'public/knowledge/chapters.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1))
print(len(rows),len({(r['grade'],r['book']) for r in rows}))
