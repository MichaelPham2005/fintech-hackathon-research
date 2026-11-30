import json,csv
from collections import defaultdict
from pathlib import Path
r=Path(__file__).resolve().parents[1]
review=json.loads((r/'results/knowledge_semantic_adjudication.json').read_text(encoding='utf-8'))
cases={c['caseId']:c for c in map(json.loads,(r/'data/research_dev.jsonl').read_text(encoding='utf-8').splitlines())}
stats=defaultdict(lambda:dict(supported=0,unsupported=0,ambiguous=0,required=0,required_hits=0))
key=lambda f:(f['kind'],f['taxonomyId'],f['actor'],f['assertion'])
for record in review['records']:
 cfg=record['config'];cp=next(x for x in cases[record['case_id']]['checkpoints']if x['afterIndex']==record['checkpoint_index']);found=set()
 for finding in record['findings']:
  raw=finding['raw'];label=raw['taxonomyId'];classification=finding['raw_review']['full_output_classification']
  if classification not in ['supported','unsupported','ambiguous']:classification='ambiguous'
  stats[(cfg,label)][classification]+=1
  if classification=='supported':found.add(key(raw))
 for gold in cp['observations']:
  stat=stats[(cfg,gold['taxonomyId'])];stat['required']+=1;stat['required_hits']+=int(key(gold)in found)
rows=[]
for (config,label),stat in sorted(stats.items()):
 n=stat['supported']+stat['unsupported']+stat['ambiguous'];rows.append(dict(config=config,label=label,**stat,reviewedPrecisionLower=stat['supported']/n if n else None,reviewedPrecisionUpper=(stat['supported']+stat['ambiguous'])/n if n else None,partialRequiredRecall=stat['required_hits']/stat['required']if stat['required']else None))
(r/'results/per_label_semantics.json').write_text(json.dumps({'scope':'8 development checkpoints per configuration; independently agent-adjudicated raw candidates. Required-label recall is partial reference, not exhaustive annotation. Missing responses miss required observations. No macroF1/population claim.','rows':rows},indent=2),encoding='utf-8')
with (r/'results/per_label_semantics.csv').open('w',newline='',encoding='utf-8')as f:
 writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
print({'labelConfigurationRows':len(rows),'macroF1':'INCONCLUSIVE_NONEXHAUSTIVE_GOLD'})
