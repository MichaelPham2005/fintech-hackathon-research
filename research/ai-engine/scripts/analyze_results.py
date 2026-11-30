import json,math,sys,hashlib
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
paths=[Path(x) for x in sys.argv[1:]] or sorted((root/'results').glob('*_[0-9]*.json'))
records=[];provenance=[];planned={}
for p in paths:
 try:d=json.loads(p.read_text(encoding='utf-8-sig'))
 except (ValueError,OSError):continue
 if 'records' not in d:continue
 snapshot=d.get('snapshot',{});selected=set(snapshot.get('caseIds',[]));matches=[f for f in (root/'data').glob('*.jsonl')if hashlib.sha256(f.read_bytes()).hexdigest()==snapshot.get('datasetSha256')];
 if matches:
  if matches[0].stem=='research_eval' and not (root/'configs/selection_freeze.json').exists():raise RuntimeError('Evaluation analysis remains sealed')
  cases=[json.loads(line)for line in matches[0].read_text(encoding='utf-8').splitlines()if line.strip()];cps=[cp for c in cases if c['caseId'] in selected for cp in c['checkpoints']]
  for config in snapshot.get('configs',[]):planned[(p.stem.rsplit('_',1)[0],snapshot.get('mode','unknown'),config)]=cps
 provenance.append({'file':p.name,'sourceUnchanged':d.get('sourceUnchanged'),'abortReason':d.get('abortReason')})
 for r in d['records']:records.append(dict(r,artifact=p.name,stage=p.stem.rsplit('_',1)[0],mode=d.get('snapshot',{}).get('mode','unknown')))
order={'INFO':0,'CAUTION':1,'WARNING':2,'CRITICAL':3}
summary=[]
for stage,mode,config in sorted({(r['stage'],r['mode'],r['config']) for r in records}):
 rows=[r for r in records if r['config']==config and r['stage']==stage and r['mode']==mode];valid=[r for r in rows if not r['error'] and r['decision']];lat=sorted(r['fullDecisionMs'] for r in valid)
 def quantile(p):return round(lat[max(0,math.ceil(len(lat)*p)-1)],2) if lat else None
 cps=[r for r in rows if r['goldCheckpoint']['requiredMin']=='CRITICAL'];noncrit=[r for r in rows if r['goldCheckpoint']['maxAllowed']!='CRITICAL'];nowarn=[r for r in rows if order[r['goldCheckpoint']['maxAllowed']]<2]
 sumfield=lambda field:sum(r['metrics'][field] for r in rows)
 plan=planned.get((stage,mode,config));obs=sum(len(cp['observations'])for cp in plan)if plan is not None else sumfield('gold');tokens=sum(r['usage'].get('promptTokenCount',0) for r in rows);output=sum(r['usage'].get('candidatesTokenCount',0)+r['usage'].get('thoughtsTokenCount',0) for r in rows)
 summary.append({'stage':stage,'mode':mode,'config':config,'attempted':len(rows),'plannedCheckpoints':len(plan)if plan is not None else None,'unattemptedCheckpoints':max(0,len(plan)-len(rows))if plan is not None else None,'apiResponses':sum(r['status']==200 for r in rows),'validDecisions':len(valid),'missing':len(rows)-len(valid),'timeouts':sum(r['error']=='TIMEOUT' for r in rows),'rateLimits':sum(r['status']==429 for r in rows),'requiredObservationRecall':{'hits':sumfield('tp'),'n':obs},'criticalRecallPlanned':{'hits':sum(bool(r['withinRange']) for r in cps),'n':sum(cp['requiredMin']=='CRITICAL'for cp in plan)if plan is not None else len(cps)},'timelyCriticalRecallPlanned':{'hits':sum(bool(r['timelySeverityCorrect']) for r in cps),'n':sum(cp['requiredMin']=='CRITICAL'for cp in plan)if plan is not None else len(cps)},'falseCritical':{'errors':sum(bool(r['decision'])and r['decision']['riskLevel']=='CRITICAL' for r in noncrit),'decided':sum(bool(r['decision'])for r in noncrit),'eligibleAttempted':len(noncrit),'missing':sum(not bool(r['decision'])for r in noncrit)},'falseWarningPlus':{'errors':sum(bool(r['decision'])and order[r['decision']['riskLevel']]>=2 for r in nowarn),'decided':sum(bool(r['decision'])for r in nowarn),'eligibleAttempted':len(nowarn),'missing':sum(not bool(r['decision'])for r in nowarn)},'validDeliveryWithin2s':sum(r['deadlinePass']for r in rows),'successfulLatencyMs':{'p50':quantile(.5),'p95':quantile(.95),'max':round(max(lat),2)if lat else None},'fabricatedEvidenceResponses':sum(bool(r['validation']and r['validation']['fabricatedEvidenceDetected'])for r in rows),'requiredReferencePrecision':{'matched':sumfield('tp'),'predicted':sumfield('predicted'),'warning':'Nonexhaustive annotation; not adjudicated semantic precision'},'semanticMacroF1':'INCONCLUSIVE_NONEXHAUSTIVE_ANNOTATIONS','inputTokens':tokens,'outputAndThinkingTokens':output,'cachedTokensReportedSum':sum(r['usage'].get('cachedContentTokenCount',0)for r in rows),'cacheFieldPresentResponses':sum('cachedContentTokenCount'in r['usage']for r in rows),'cacheMeasurement':'Field absent means no measured cache hit rate; do not equate a default sum0 with explicit0 telemetry','estimatedPaidListUSD':round(tokens*.25/1e6+output*1.5/1e6,6),'costNote':'Cached discount not applied; failed calls may omit usage so actual billing unknown; not a bill'})
report={'provenance':provenance,'summaries':summary,'limitations':'Small paired synthetic development/held-out pilot. Planned critical/observation denominators include unattempted checkpoints where frozen dataset is available; conditional false alarms report attempted eligible/decided/missing and unattempted count separately. Missing never benign. No physical latency claim.'}
(root/'results/aggregate.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(summary,indent=2))
