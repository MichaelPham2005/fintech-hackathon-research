"""Offline scoring only; consumes no quota. Independent pre-outcome annotations."""
from pathlib import Path
import json, sys, math, collections

HERE=Path(__file__).resolve().parent
run=Path(sys.argv[1]) if len(sys.argv)>1 else sorted((HERE/'results').iterdir())[-1]
raw=json.loads((run/'raw.json').read_text(encoding='utf-8'))
inputs={x['id']:x for x in json.loads((run/'inputs.json').read_text(encoding='utf-8'))}
review=json.loads((HERE/'annotation_review.json').read_text(encoding='utf-8'))
recent=json.loads((HERE/'recent_context_annotation.json').read_text(encoding='utf-8'))
gold={(x['caseId'],x['afterIndex']):x for x in review['checkpoints']}
recentgold={(x['caseId'],x['afterIndex']):x for x in recent['checkpoints']}
def percentile(values,p):
 if not values:return None
 v=sorted(values);i=(len(v)-1)*p;lo=math.floor(i);hi=math.ceil(i)
 return v[lo]+(v[hi]-v[lo])*(i-lo)
def options(label,spans):
 result=[]
 for x in [label]+label.get('acceptableAlternatives',[]):
  evidence=[s['id'] for s in spans if s['id'].split('@')[0] in x['evidenceSpanIds']]
  result.append({'assertion':x['assertion'],'actor':x['speaker'],'evidence':evidence or ['NONE']})
 return result
rows=[]
for record in raw['records']:
 item=inputs[record['inputId']];spans=json.loads(item['input'])['spans']
 annotation=(recentgold if item['context']=='recent2' else gold)[item['caseId'],item['afterIndex']]
 answers=record['answers'];issues=[];concepts=[]
 for label in annotation['labels']:
  c=label['concept'];choices=options(label,spans)
  predicted={field:answers.get(c+'_'+field) for field in ('assertion','actor','evidence')} if answers else None
  fieldcorrect={f:bool(predicted) and any(predicted[f] in o[f] if f=='evidence' else predicted[f]==o[f] for o in choices) for f in ('assertion','actor','evidence')}
  joint=bool(predicted) and any(all(predicted[f] in o[f] if f=='evidence' else predicted[f]==o[f] for f in ('assertion','actor','evidence')) for o in choices)
  direct_gold=any(o['assertion']=='DIRECT' for o in choices)
  direct_pred=bool(predicted) and predicted['assertion']=='DIRECT'
  consistent=None if not predicted else ((predicted['actor']=='UNKNOWN' and predicted['evidence']=='NONE') if predicted['assertion']=='ABSENT' else predicted['evidence']!='NONE')
  concepts.append({'concept':c,'expected':choices,'predicted':predicted,'fieldCorrect':fieldcorrect,'jointCorrect':joint,'goldDirect':direct_gold,'predictedDirect':direct_pred,'crossFieldConsistent':consistent,'strictCrossFieldConsistent':None if not predicted else (True if predicted['assertion']=='UNCERTAIN' else consistent)})
  if not joint:issues.append(c)
 rows.append({'inputId':item['id'],'caseId':item['caseId'],'context':item['context'],'model':record['model'],'available':answers is not None,'deadlinePass':record['deadlinePass'],'status':record['status'],'error':record['error'],'latencyMs':record['fullDecisionMs'],'concepts':concepts,'issues':issues})
summary={}
for model in raw['config']['models']:
 rs=[r for r in rows if r['model']==model];cs=[c for r in rs for c in r['concepts']]
 originals=[r for r in raw['records'] if r['model']==model];times=[r['fullDecisionMs'] for r in originals];validtimes=[r['fullDecisionMs'] for r in originals if r['answers']]
 n_input=n_output=n_thinking=0
 for r in originals:
  b=r['rawResponse'] or {};u=b.get('usage',{}) if model=='gemini-decision-1' else b.get('usageMetadata',{})
  n_input+=u.get('total_input_tokens',u.get('promptTokenCount',0));n_output+=u.get('total_output_tokens',u.get('candidatesTokenCount',0));n_thinking+=u.get('thoughtsTokenCount',0)
 tp=sum(c['goldDirect'] and c['predictedDirect'] for c in cs);fp=sum(not c['goldDirect'] and c['predictedDirect'] for c in cs);fn=sum(c['goldDirect'] and not c['predictedDirect'] for c in cs)
 summary[model]={'attempts':len(rs),'available':sum(r['available'] for r in rs),'missing':sum(not r['available'] for r in rs),'deadlineDelivered':sum(r['deadlinePass'] for r in rs),'fieldCorrect':{f:sum(c['fieldCorrect'][f] for c in cs) for f in ('assertion','actor','evidence')},'conceptDecisions':len(cs),'jointCorrect':sum(c['jointCorrect'] for c in cs),'directTP':tp,'directFP':fp,'directFN':fn,'directPrecision':tp/(tp+fp) if tp+fp else None,'directRecall':tp/(tp+fn) if tp+fn else None,'directJointCorrect':sum(c['goldDirect'] and c['jointCorrect'] for c in cs),'directRequired':sum(c['goldDirect'] for c in cs),'controlFalseDirect':fp,'controlCount':sum(not c['goldDirect'] for c in cs),'crossFieldInconsistent':sum(c['crossFieldConsistent'] is False for c in cs),'strictCrossFieldInconsistent':sum(c['strictCrossFieldConsistent'] is False for c in cs),'latencyAllAttempts':{'p50':percentile(times,.5),'p95':percentile(times,.95),'max':max(times,default=None)},'latencyAvailable':{'p50':percentile(validtimes,.5),'p95':percentile(validtimes,.95),'max':max(validtimes,default=None)},'inputTokens':n_input,'outputTokens':n_output,'thinkingTokens':n_thinking,'estimatedPaidListUSD':n_input*(.1 if model=='gemini-decision-1' else .3)/1e6+(n_output+n_thinking)*2.5/1e6,'perConcept':{c:{'jointCorrect':sum(x['jointCorrect'] for x in cs if x['concept']==c),'count':sum(x['concept']==c for x in cs),'directTP':sum(x['goldDirect'] and x['predictedDirect'] for x in cs if x['concept']==c),'directFP':sum(not x['goldDirect'] and x['predictedDirect'] for x in cs if x['concept']==c)} for c in ('DISCLOSE_SECRET','TRANSFER','VERIFICATION_OBSTRUCTION','INSTALL_APP')}}
report={'note':'Development diagnostic, not heldout or population accuracy. Four-concept single governing-status contract; no policy severity. Input assembly excluded from timing. Missing answers count incorrect. Actual billing unknown; list estimates exclude unreported failure usage. Percentiles linear interpolation. Independently reviewed agent labels, not human gold. Recent-only labels adapted to visible input; historical loss reported separately.','summary':summary,'sourceUnchanged':all(r['sourceUnchanged'] for r in raw['records']),'abortReason':raw['abortReason'],'rows':rows}
(run/'metrics.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,indent=2))
