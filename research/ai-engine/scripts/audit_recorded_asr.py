import json,re,unicodedata
from pathlib import Path
r=Path(__file__).resolve().parents[1];root=r.parents[1];base=root/'feasibility-tests'
source=base/'reports/feasibility/raw/e2e_spike_v21_1795946758068.json';raw=json.loads(source.read_text(encoding='utf-8'));clips={c['audioId']:c for c in json.loads((base/'datasets/audio/audio_manifest.json').read_text(encoding='utf-8'))['clips']}
def norm(s):return re.sub(r'[^\w]+',' ',unicodedata.normalize('NFC',s).casefold()).strip()
def distance(a,b):
 prev=list(range(len(b)+1))
 for i,x in enumerate(a,1):
  row=[i]
  for j,y in enumerate(b,1):row.append(min(row[-1]+1,prev[j]+1,prev[j-1]+(x!=y)))
  prev=row
 return prev[-1]
rows=[]
for trace in raw['e2eTraces']:
 c=clips[trace['audioId']];diag=trace.get('diagnosticTrace')or{};snapshot=diag.get('transcriptSnapshot')or[];hyp=' '.join(s['textRedacted']for s in snapshot);ref=c['referenceText'];words=norm(ref).split();errors=distance(words,norm(hyp).split())if hyp else None
 rows.append({'audioId':c['audioId'],'synthetic':c['synthetic'],'reference':ref,'normalizedRecordedStt':hyp or None,'tokenEditDistance':errors,'referenceWhitespaceTokens':len(words),'normalizedWhitespaceWER':errors/len(words)if errors is not None and words else None,'criticalTermExactMatches':{t:norm(t)in norm(hyp)for t in c['criticalTerms']},'historicalDecision':trace['emittedRisk'],'historicalFallback':diag.get('usedDegradedFallback'),'historicalProviderError':(diag.get('provider')or{}).get('errorCode')})
report={'source':str(source.relative_to(root)),'mode':'Offline reuse of historical synthetic normalized ASR; no provider requests','rows':rows,'limitations':'Whitespace-token WER and lexical term matches only; Vietnamese word segmentation differs. Normalized/redacted text, not original raw ASR. Missing literal terms do not establish semantic evidence missing. No current prompt/memory re-inference, no natural regional speech, no physical cue claim.'}
(r/'results/recorded_asr_audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print({'recordedSyntheticClips':len(rows),'providerRequests':0})
