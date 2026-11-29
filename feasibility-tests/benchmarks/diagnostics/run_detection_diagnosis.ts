import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { toInferenceSpans,validateExtractionOutput } from '../common/validator.js';
import { evaluateDeterministicPolicy } from '../common/policy_engine.js';
import { loadAndCompileKnowledgeBase } from '../common/kb_compiler.js';
import { AuthoritativeSessionStateManager } from '../architecture/run_architecture_comparison.js';
import { TemporalBenchmarkCaseSchema } from '../common/contracts.js';
const kb=loadAndCompileKnowledgeBase('feasibility_seed');
export function runLocalDiagnosis(){
 const dir='reports/feasibility/raw';const id=Date.now();
 const sources=['benchmarks/common/validator.ts','benchmarks/common/policy_engine.ts','benchmarks/architecture/run_architecture_comparison.ts','benchmarks/ai_core/deadline_scheduler.ts','benchmarks/ai_core/gemini_adapter.ts','prompts/feasibility/extractor_v2_1_compact.ts','benchmarks/diagnostics/run_detection_diagnosis.ts'];
 const hash=()=>Object.fromEntries([...sources,...fs.readdirSync('src/ai-core').filter(f=>f.endsWith('.ts')).map(f=>'src/ai-core/'+f)].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));const manifest=hash();
 fs.writeFileSync(`${dir}/diagnosis_${id}_manifest.json`,JSON.stringify({startedAt:new Date().toISOString(),node:process.version,sourceSha256:manifest},null,2));
 const cases=['datasets/dev/temporal_dev_cases.jsonl','datasets/eval/temporal_eval_cases.jsonl'].flatMap(p=>fs.readFileSync(p,'utf8').trim().split(/\r?\n/).map(l=>TemporalBenchmarkCaseSchema.parse(JSON.parse(l))));
 const oracles=cases.map(c=>{
  const spans=Array.from(new Map(toInferenceSpans(c.segments).map(s=>[s.spanId,s])).values());const manager=new AuthoritativeSessionStateManager(c.caseId,kb);
  // All-final gold is an annotation diagnostic, never runtime inference input.
  const candidates=c.gold.observations.map(o=>({kind:o.kind,taxonomyId:o.taxonomyId,actor:o.actor,assertion:o.assertion,observationSupport:'SUPPORTED',evidence:o.evidenceSegmentIds.map(spanId=>({spanId,quote:spans.find(s=>s.spanId===spanId)!.textRedacted}))}));
  const val=validateExtractionOutput({rawJsonText:JSON.stringify({findings:candidates,scenarioHypotheses:[],uncertainties:[],truncated:false}),authorizedSpans:spans,callId:c.caseId,observedAtMs:c.durationMs,stateVersion:1,consentEpoch:1,sourcePath:'FAST_LLM'});
  const manuallyAttributed=candidates.map((f,i)=>({findingId:`gold_${i}`,callId:c.caseId,observedAtMs:c.durationMs,kind:f.kind,taxonomyId:f.taxonomyId,actor:f.actor,assertion:f.assertion,observationSupport:'SUPPORTED' as const,evidence:f.evidence.map(e=>{const sp=spans.find(s=>s.spanId===e.spanId)!;return {sourceCallId:c.caseId,spanId:sp.spanId,revision:sp.revision,quote:e.quote,startMs:sp.startMs,endMs:sp.endMs,speaker:sp.speaker,provenance:'CURRENT_CALL' as const};}),status:'ACTIVE' as const,sourcePath:'FAST_LLM' as const,stateVersion:1,consentEpoch:1}));
  const policy=evaluateDeterministicPolicy({callId:c.caseId,stateVersion:1,consentEpoch:1,findings:manuallyAttributed,analysisStatus:'OK',kb});
  const after=manager.commit({jobId:'oracle',sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:c.durationMs,baseStateVersion:0,validatedFindings:val.validatedFindings,updatedSpans:spans});
  return {caseId:c.caseId,expected:c.gold.requiredMinSeverity,maxAllowed:c.gold.maxAllowedSeverity,category:c.category,referenceTranscript:c.segments,gold:c.gold,EXP_A:{severity:policy.riskLevel,rules:policy.reasonCodes,note:'Taxonomy and actor manually specified by gold; full supplied evidence clauses. Annotation interpretation still requires human review.'},EXP_B:{candidates,accepted:val.validatedFindings,rejected:val.errors,semanticAdjustments:val.semanticAdjustmentCount,stateAfter:manager.findings,severity:after.decision?.riskLevel,rules:after.decision?.reasonCodes}};
 });
 const historical=JSON.parse(fs.readFileSync(`${dir}/live_temporal_temporal_eval_1795944258955.json`,'utf8'));
 const failed=historical.records.filter((r:any)=>r.checkpointRequiredMin==='CRITICAL'&&!r.checkpointCorrect).map((r:any)=>{
  const c=cases.find(c=>c.caseId===r.caseId)!;
  const categories=r.timedOut?['LLM_TIMEOUT']:r.rateLimited?['PROVIDER_RATE_LIMIT']:!r.wireValid?['INVALID_MODEL_OUTPUT']:['UNKNOWN_INSUFFICIENT_EVIDENCE'];
  return {caseId:r.caseId,checkpoint:r.checkpointId,expected:'CRITICAL',actual:r.predictedRisk,categories,evidence:r,referencePrefix:c.segments.slice(0,r.eventIndex+1),goldCheckpoint:c.gold.checkpoints.find(cp=>cp.checkpointId===r.checkpointId),goldObservations:c.gold.observations,missing:['raw LLM response','parsed/accepted/rejected findings','state before/after','exact historical inference payload and prior state','policy rules'],oracle:oracles.find(o=>o.caseId===r.caseId)};
 });
 const old=JSON.parse(fs.readFileSync(`${dir}/e2e_spike.json`,'utf8'));const revised=JSON.parse(fs.readFileSync(`${dir}/e2e_spike_v21_1795943923029.json`,'utf8'));const audio=JSON.parse(fs.readFileSync('datasets/audio/audio_manifest.json','utf8'));
 const e2e=revised.e2eTraces.filter((t:any)=>t.expectedRisk==='CRITICAL'&&t.emittedRisk!=='CRITICAL').map((t:any)=>({caseId:t.audioId,expected:t.expectedRisk,actual:t.emittedRisk,categories:['UNKNOWN_INSUFFICIENT_EVIDENCE'],reference:audio.clips.find((a:any)=>a.audioId===t.audioId),currentTrace:t,historicalTrace:old.e2eTraces.find((a:any)=>a.audioId===t.audioId),missing:['actual STT output','raw response','accepted/rejected findings','degradation/fallback origin','policy rules'],note:'~1940ms AI time is consistent with deadline fallback but does not prove it. Older runner silently used deterministic fallback; old CRITICAL outputs cannot all be attributed to successful Gemini extraction.'}));
 if(JSON.stringify(hash())!==JSON.stringify(manifest))throw new Error('Source changed during experiment');
 const report={executedAt:new Date().toISOString(),sourceManifest:`diagnosis_${id}_manifest.json`,oracles,failedCriticalCheckpoints:failed,e2e,EXP_C:'Historical temporal/E2E raw outputs absent: replay unavailable; do not invent them.',EXP_D:'Actual E2E STT strings absent: reference-vs-actual comparison unavailable.',outputTokens:historical.records.filter((r:any)=>r.apiSuccess).map((r:any)=>({caseId:r.caseId,tokens:r.outputTokens,error:r.errorCode})),limitations:'Oracle findings are annotation diagnostics, not model accuracy or production latency evidence.'};
 fs.writeFileSync(`${dir}/diagnosis_${id}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({artifact:`diagnosis_${id}.json`,failed:failed.map((f:any)=>({case:f.caseId,categories:f.categories})),oracleCritical:oracles.filter(o=>o.expected==='CRITICAL').map(o=>({case:o.caseId,A:o.EXP_A.severity,B:o.EXP_B.severity,rejected:o.EXP_B.rejected}))},null,2));return report;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])runLocalDiagnosis();
