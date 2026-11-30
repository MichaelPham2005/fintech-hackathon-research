import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {SYSTEM_PROMPT_V2_1_COMPACT,COMPACT_WIRE_SCHEMA_V2_1_JSON,parseAndExpandCompactWireV2_1} from '../../../feasibility-tests/src/ai-core/extractor_v2_1_compact.js';
import {validateExtractionOutput,type ValidationReport} from '../../../feasibility-tests/src/ai-core/validator.js';
import {AuthoritativeSessionStateManager} from '../../../feasibility-tests/src/ai-core/state_reducer.js';
import {loadAndCompileKnowledgeBase} from '../../../feasibility-tests/src/ai-core/kb_compiler.js';
import {latestPrefix,payload,score,type Case} from '../scripts/run_experiment.js';
import {validateClauseCandidate} from './clause_candidate.js';
import type {ValidatedFinding} from '../../../feasibility-tests/src/ai-core/contracts.js';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../..');
const require=createRequire(path.join(root,'feasibility-tests/package.json'));
require('dotenv').config({path:process.env.CALLSHIELD_ENV_FILE,override:true});
const hash=(v:string|Buffer)=>crypto.createHash('sha256').update(v).digest('hex');
const relative=(f:string)=>path.relative(root,f).replaceAll('\\','/');
export function seedValidatedState(manager:{findings:ValidatedFinding[];stateVersion:number},findings:ValidatedFinding[]){manager.findings=structuredClone(findings);manager.stateVersion=Math.max(0,...findings.map(f=>f.stateVersion));}
function manifest(){
 const files=[...fs.readdirSync(here).filter(f=>/\.(ts|md|json)$/.test(f)).map(f=>path.join(here,f)),...fs.readdirSync(path.join(root,'feasibility-tests/src/ai-core')).filter(f=>f.endsWith('.ts')).map(f=>path.join(root,'feasibility-tests/src/ai-core',f)),...['feasibility-tests/package.json','feasibility-tests/package-lock.json','research/ai-engine/scripts/run_experiment.ts','research/ai-engine/data/research_dev.jsonl','research/ai-engine/results/baseline_1796017204233.json','research/ai-engine/prompts/K3_development_playbook.txt','docs/04_vietnam_scam_knowledge_base.json'].map(f=>path.join(root,f))];
 return Object.fromEntries(files.map(f=>[relative(f),hash(fs.readFileSync(f))]));
}
function valid(v:ValidationReport){return v.schemaValid&&!v.rejectedFindingCount&&!v.fabricatedEvidenceDetected&&!v.invalidSpanRefCount&&!v.quoteMismatchCount&&!v.parsedExtraction?.truncated;}
async function main(){
 if(!process.env.GEMINI_API_KEY)throw Error('GEMINI_API_KEY missing');
 if(!fs.existsSync(path.join(here,'annotation_review.json')))throw Error('Independent annotation review required before freeze');
 const followup=process.argv.includes('--memory-followup');
 const cases:Case[]=fs.readFileSync(path.join(root,'research/ai-engine/data/research_dev.jsonl'),'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s)).filter((c:Case)=>(followup?['RDEV_01','RDEV_06']:['RDEV_01','RDEV_02','RDEV_05','RDEV_06']).includes(c.caseId)).map((c:Case)=>followup?{...c,checkpoints:c.checkpoints.filter(cp=>cp.afterIndex===c.checkpoints.at(-1)!.afterIndex)}:c);
 const prior=JSON.parse(fs.readFileSync(path.join(root,'research/ai-engine/results/baseline_1796017204233.json'),'utf8'));
 const playbook=fs.readFileSync(path.join(root,'research/ai-engine/prompts/K3_development_playbook.txt'),'utf8');
 const kb=loadAndCompileKnowledgeBase('feasibility_seed',path.join(root,'feasibility-tests'));
 const source=manifest(),out=path.join(here,'results',String(Date.now()));fs.mkdirSync(out,{recursive:true});
 for(const file of Object.keys(source)){const dest=path.join(out,'source',file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,file),dest);}
 const config={model:'gemini-3.5-flash-lite',promptVersion:'callshield.semantic-extractor.v2.1-compact',thinking:'minimal',temperature:0,maxOutputTokens:1536,timeoutMs:12000,mode:'semantic diagnostic; posthoc direct AI decision<2s',maxAttempts:followup?8:32,spacingMs:5000,repetitions:2,arms:followup?['M5_BASE','M5']:['K0','K3'],experiment:followup?'K3 evidence-memory failure isolation':'K0 versus K3 paired verification',sourceSha256:source,node:process.version,head:require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root}).toString().trim(),memory:followup?'K3 fixed, recent2 plus identical baseline priors; M5 adds source quotations and revision/time/provenance':'M5_BASE recent2 plus identical actual historical baseline stateBefore; not gold',billing:'Unknown; list estimates only',note:'No queue/STT/client/physical alert; original full decision path timed before separate candidate replay. Borrowed synthetic prior call IDs are provenance, not a cross-session isolation experiment.'};
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(config,null,2));
 const records:Record<string,unknown>[]=[];let lastStart=-Infinity,abortReason:string|null=null;
 outer:for(let repetition=0;repetition<2;repetition++)for(const [caseIndex,c] of cases.entries())for(const [cpIndex,cp] of c.checkpoints.entries())for(const arm of (repetition+caseIndex+cpIndex)%2?[...config.arms].reverse():config.arms){
  if(records.length>=config.maxAttempts)break outer;
  const delay=5000-(performance.now()-lastStart);if(delay>0)await new Promise(r=>setTimeout(r,delay));
  if(JSON.stringify(source)!==JSON.stringify(manifest()))throw Error('Source changed before provider request');
  const seed=prior.records.find((r:any)=>r.caseId===c.caseId&&r.checkpointIndex===cp.afterIndex);if(!seed)throw Error('Missing fixed prior');
  const stateKey=`generation|${repetition}|${c.caseId}|${arm}`;
  const manager=new AuthoritativeSessionStateManager(stateKey,kb);seedValidatedState(manager,seed.stateBefore);
  const before=structuredClone(manager.findings),start=performance.now();lastStart=start;
  const spans=latestPrefix(c,cp.afterIndex),now=Math.max(...spans.map(s=>s.endMs));
  const user=payload(spans,before,followup?arm:'M5_BASE',now,c.segments[cp.afterIndex]),system=SYSTEM_PROMPT_V2_1_COMPACT+(arm==='K3'||followup?'\n'+playbook:'');
  const requestBody={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:user}]}],generationConfig:{temperature:0,maxOutputTokens:1536,responseMimeType:'application/json',responseSchema:COMPACT_WIRE_SCHEMA_V2_1_JSON,thinkingConfig:{thinkingLevel:'minimal'}}};
  let status:number|null=null,error:string|null=null,rawResponse:any=null,rawText='',finishReason:string|null=null,wire:ReturnType<typeof parseAndExpandCompactWireV2_1>|null=null,validation:ValidationReport|null=null,decision:unknown=null,providerCompleteMs=0;
  try{
   const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify(requestBody),signal:AbortSignal.timeout(12000)});
   status=response.status;rawResponse=await response.json();providerCompleteMs=performance.now()-start;
   if(!response.ok)error=rawResponse.error?.status??'HTTP_'+status;
   else{
    finishReason=rawResponse.candidates?.[0]?.finishReason??null;
    rawText=(rawResponse.candidates?.[0]?.content?.parts??[]).filter((p:any)=>!p.thought).map((p:any)=>p.text??'').join('');
    if(finishReason!=='STOP')error=finishReason==='MAX_TOKENS'?'OUTPUT_TRUNCATED':'NON_STOP_FINISH';
    else{
     wire=parseAndExpandCompactWireV2_1(rawText);
     if(!wire.wireValid||!wire.canonicalJson)error='WIRE_INVALID';
     else{
      validation=validateExtractionOutput({rawJsonText:wire.canonicalJson,authorizedSpans:spans,callId:stateKey,observedAtMs:now,stateVersion:manager.stateVersion+1,consentEpoch:1,sourcePath:'FAST_LLM'});
      if(!valid(validation))error='VALIDATION_DEGRADED';
      else decision=manager.commit({jobId:String(records.length),sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:now,baseStateVersion:manager.stateVersion,validatedFindings:validation.validatedFindings,updatedSpans:spans,modelUncertainties:validation.parsedExtraction?.uncertainties}).decision;
     }
    }
   }
  }catch(e){error=e instanceof Error?(['AbortError','TimeoutError'].includes(e.name)?'TIMEOUT':e.message):'UNKNOWN_ERROR';providerCompleteMs=performance.now()-start;}
  const fullDecisionMs=performance.now()-start;
  let candidate:unknown=null;
  if(wire?.canonicalJson){
   const replayStart=performance.now(),other=new AuthoritativeSessionStateManager(stateKey,kb);seedValidatedState(other,before);
   const trial=validateClauseCandidate({rawJsonText:wire.canonicalJson,authorizedSpans:spans,callId:stateKey,observedAtMs:now,stateVersion:other.stateVersion+1,consentEpoch:1,sourcePath:'FAST_LLM'});
   const candidateValid=valid(trial.report);
   const candidateDecision=candidateValid?other.commit({jobId:String(records.length),sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:now,baseStateVersion:other.stateVersion,validatedFindings:trial.report.validatedFindings,updatedSpans:spans,modelUncertainties:trial.report.parsedExtraction?.uncertainties}).decision:null;
   candidate={...trial,valid:candidateValid,decision:candidateDecision,stateAfter:other.findings,metrics:score(candidateValid?other.findings.filter(f=>f.status==='ACTIVE'):[],cp),extraReplayMs:performance.now()-replayStart};
  }
  const good=decision!==null,sourceUnchanged=JSON.stringify(source)===JSON.stringify(manifest());
  records.push({repetition,caseId:c.caseId,checkpointIndex:cp.afterIndex,category:c.category,arm,requestBody,inputPayload:JSON.parse(user),status,error,finishReason,rawResponse,rawText,wireErrors:wire?.errors??[],canonical:wire?.canonicalJson?JSON.parse(wire.canonicalJson):null,validation,stateBefore:before,stateAfter:manager.findings,decision,providerCompleteMs,fullDecisionMs,deadlinePass:good&&fullDecisionMs<2000,metrics:score(good?manager.findings.filter(f=>f.status==='ACTIVE'):[],cp),extractionMetrics:score(good?validation?.validatedFindings??[]:[],cp),goldCheckpoint:cp,candidate,sourceUnchanged,firstRequestInProcess:records.length===0});
  fs.writeFileSync(path.join(out,'raw.json'),JSON.stringify({config,abortReason,records},null,2));
  console.log(JSON.stringify({n:records.length,repetition,case:c.caseId,cp:cp.afterIndex,arm,status,error,ms:Math.round(fullDecisionMs),risk:(decision as any)?.riskLevel}));
  if(!sourceUnchanged)throw Error('Source changed during request');
  if(status!==null&&[400,401,402,403,429].includes(status)){abortReason='PROVIDER_STOP_'+status;break outer;}
 }
 fs.writeFileSync(path.join(out,'raw.json'),JSON.stringify({config,abortReason,records},null,2));console.log('RESULT_DIRECTORY='+out);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
