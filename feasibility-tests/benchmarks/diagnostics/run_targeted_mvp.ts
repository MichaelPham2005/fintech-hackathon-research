import fs from 'node:fs';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { performance } from 'node:perf_hooks';
import { GeminiCompactExtractorAdapter } from '../../src/ai-core/gemini_adapter.js';
import { AuthoritativeSessionStateManager } from '../../src/ai-core/state_reducer.js';
import { loadAndCompileKnowledgeBase } from '../../src/ai-core/kb_compiler.js';
import { validateExtractionOutput,toInferenceSpans } from '../../src/ai-core/validator.js';
import { InferenceSpanInput } from '../../src/ai-core/contracts.js';
import { TemporalBenchmarkCaseSchema } from '../common/evaluation_contracts.js';
dotenv.config({override:true});
const cases=fs.readFileSync('datasets/eval/temporal_eval_cases.jsonl','utf8').trim().split(/\r?\n/).map(l=>TemporalBenchmarkCaseSchema.parse(JSON.parse(l))).filter(c=>['TEVAL_01_SC01_165S_SPACED_AUTHORITY','TEVAL_16_DELAYED_STT_REVISION_SCAM_REVEAL'].includes(c.caseId));
const files=['benchmarks/diagnostics/run_targeted_mvp.ts',...fs.readdirSync('src/ai-core').filter(f=>f.endsWith('.ts')).map(f=>'src/ai-core/'+f)];
const hash=()=>Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));const manifest=hash(),id=Date.now(),out=`reports/feasibility/raw/mvp_targeted_${id}`;
fs.writeFileSync(`${out}_manifest.json`,JSON.stringify({manifest,model:'gemini-3.1-flash-lite',thinking:'minimal',outputAllowance:1536,timeoutMs:1940,context:'last2+validatedState',plannedRequests:cases.reduce((n,c)=>n+c.segments.length,0),node:process.version},null,2));
const records:unknown[]=[];const adapter=new GeminiCompactExtractorAdapter({apiKey:process.env.GEMINI_API_KEY??''});
outer:for(const c of cases){const mgr=new AuthoritativeSessionStateManager(c.caseId,loadAndCompileKnowledgeBase('feasibility_seed'));const spans=new Map<string,InferenceSpanInput>();
 for(const [index,segment] of c.segments.entries()){
  const sp=toInferenceSpans([segment])[0];spans.set(sp.spanId,sp);const before=structuredClone(mgr.findings),start=performance.now();
  const provider=await adapter.extract({callId:c.caseId,consentEpoch:1,recentSpans:[...spans.values()].sort((a,b)=>a.endMs-b.endMs).slice(-2),priorActiveFindings:mgr.findings.filter(f=>f.status==='ACTIVE'),timeoutMs:1940,syntheticDiagnostics:true});
  const val=provider.canonicalExtractionJson?validateExtractionOutput({rawJsonText:provider.canonicalExtractionJson,authorizedSpans:[...spans.values()],callId:c.caseId,observedAtMs:sp.endMs,stateVersion:mgr.stateVersion+1,consentEpoch:1,sourcePath:'FAST_LLM'}):null;
  const commit=val?mgr.commit({jobId:`${index}`,sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:sp.endMs,baseStateVersion:mgr.stateVersion,validatedFindings:val.validatedFindings,updatedSpans:[sp],analysisDegraded:!val.schemaValid||val.rejectedFindingCount>0}):null;
  records.push({caseId:c.caseId,index,transcript:[...spans.values()],before,provider,validation:val,after:mgr.findings,decision:commit?.decision??null,decisionMs:performance.now()-start,checkpoint:c.gold.checkpoints.find(cp=>cp.afterSegmentIndex===index)??null});
  fs.writeFileSync(`${out}.json`,JSON.stringify({records,sourceUnchanged:JSON.stringify(hash())===JSON.stringify(manifest)},null,2));
  console.log(JSON.stringify({case:c.caseId,index,error:provider.errorCode,risk:commit?.decision?.riskLevel}));
  if(provider.rateLimited||provider.httpStatus===400||provider.httpStatus===403)break outer;
  await new Promise(resolve=>setTimeout(resolve,4500));
 }
}
if(JSON.stringify(hash())!==JSON.stringify(manifest))throw new Error('Source changed');
