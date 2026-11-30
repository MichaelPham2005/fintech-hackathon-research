"""Offline analysis of frozen Compact generation responses. No API calls."""
from pathlib import Path
import json,sys,math,collections
HERE=Path(__file__).resolve().parent
run=Path(sys.argv[1]) if len(sys.argv)>1 else sorted((HERE/'results').iterdir())[-1]
a=json.loads((run/'raw.json').read_text(encoding='utf8'))
rank={'INFO':0,'CAUTION':1,'WARNING':2,'CRITICAL':3}
def quantile(values,p):
 if not values:return None
 v=sorted(values);i=(len(v)-1)*p;l=math.floor(i);h=math.ceil(i)
 return v[l]+(v[h]-v[l])*(i-l)
def latency(v):return {'p50':quantile(v,.5),'p95':quantile(v,.95),'max':max(v,default=None)}
def within(d,g):return bool(d) and rank[g['requiredMin']]<=rank[d['riskLevel']]<=rank[g['maxAllowed']]
summary={}
for arm in a['config']['arms']:
 rs=[r for r in a['records'] if r['arm']==arm];valid=[r for r in rs if r['decision'] is not None]
 critical=[r for r in rs if r['goldCheckpoint']['requiredMin']=='CRITICAL']
 controls=[r for r in rs if rank[r['goldCheckpoint']['maxAllowed']]<2]
 usage=[r['rawResponse'].get('usageMetadata',{}) for r in rs if r['rawResponse']]
 inp=sum(u.get('promptTokenCount',0) for u in usage);out=sum(u.get('candidatesTokenCount',0) for u in usage);thinking=sum(u.get('thoughtsTokenCount',0) for u in usage)
 candidate=[r for r in rs if r['candidate'] and r['candidate']['valid']]
 before_after=[{'repetition':r['repetition'],'caseId':r['caseId'],'checkpoint':r['checkpointIndex'],'adaptations':r['candidate']['adaptations'],'originalRisk':r['decision']['riskLevel'] if r['decision'] else None,'candidateRisk':r['candidate']['decision']['riskLevel'] if r['candidate']['decision'] else None} for r in rs if r['candidate'] and r['candidate']['adaptations']]
 summary[arm]={'attempts':len(rs),'http200':sum(r['status']==200 for r in rs),'validDecisions':len(valid),'missingDecisions':len(rs)-len(valid),'errors':dict(collections.Counter(r['error'] for r in rs if r['error'])),'requiredFindingHits':sum(r['metrics']['tp'] for r in rs),'requiredFindingDenominator':sum(r['metrics']['gold'] for r in rs),'severityWithinRange':sum(within(r['decision'],r['goldCheckpoint']) for r in rs),'requiredCriticalDetected':sum(r['decision'] is not None and r['decision']['riskLevel']=='CRITICAL' for r in critical),'requiredCriticalDenominator':len(critical),'timelyRequiredCritical':sum(r['decision'] is not None and r['decision']['riskLevel']=='CRITICAL' and r['fullDecisionMs']<2000 for r in critical),'controlCount':len(controls),'falseCriticalOnControls':sum(r['decision'] is not None and r['decision']['riskLevel']=='CRITICAL' for r in controls),'falseWarningPlusOnControls':sum(r['decision'] is not None and rank[r['decision']['riskLevel']]>=2 for r in controls),'deadlineDelivered':sum(r['deadlinePass'] for r in rs),'latencyAllAttempts':latency([r['fullDecisionMs'] for r in rs]),'latencyValid':latency([r['fullDecisionMs'] for r in valid]),'inputTokens':inp,'outputTokens':out,'thinkingTokens':thinking,'outputTokenRange':[min((u.get('candidatesTokenCount',0) for u in usage),default=0),max((u.get('candidatesTokenCount',0) for u in usage),default=0)],'estimatedPaidListUSD':inp*.3/1e6+(out+thinking)*2.5/1e6,'originalSemanticAdjustments':sum((r['validation'] or {}).get('semanticAdjustmentCount',0) for r in rs),'originalFabricatedEvidenceRequests':sum((r['validation'] or {}).get('fabricatedEvidenceDetected',False) for r in rs),'candidateValidDecisions':len(candidate),'candidateRequiredFindingHits':sum(r['candidate']['metrics']['tp'] for r in candidate),'candidateSeverityWithinRange':sum(within(r['candidate']['decision'],r['goldCheckpoint']) for r in candidate),'candidateAdaptations':before_after,'candidateExtraReplayMs':latency([r['candidate']['extraReplayMs'] for r in rs if r['candidate']])}
result={'note':'Repeated development prefixes, not heldout. Required recall uses original partial references and active retained state, not raw model-only extraction. Missing decisions are misses. Source state borrowed from original baseline. Full measured path excludes session/seed setup, queues/STT/client; candidate is separate offline replay, not another API call. Actual paid/free billing unknown. Linear-interpolated quantiles. Semantic precision requires separate independent adjudication.','sourceUnchanged':all(r['sourceUnchanged'] for r in a['records']),'abortReason':a['abortReason'],'summary':summary}
(run/'metrics.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,indent=2))
