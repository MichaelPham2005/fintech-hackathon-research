import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { SYSTEM_PROMPT_V2_1_COMPACT,COMPACT_WIRE_SCHEMA_V2_1_JSON,buildCompactUserPayloadV2_1,parseAndExpandCompactWireV2_1 } from '../../../feasibility-tests/src/ai-core/extractor_v2_1_compact.js';
import { validateExtractionOutput } from '../../../feasibility-tests/src/ai-core/validator.js';
import { AuthoritativeSessionStateManager } from '../../../feasibility-tests/src/ai-core/state_reducer.js';
import { loadAndCompileKnowledgeBase } from '../../../feasibility-tests/src/ai-core/kb_compiler.js';
import type { InferenceSpanInput, ValidatedFinding } from '../../../feasibility-tests/src/ai-core/contracts.js';
const require=createRequire(new URL('../../../feasibility-tests/package.json',import.meta.url));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'),research=path.join(root,'research/ai-engine');
require('dotenv').config({path:process.env.CALLSHIELD_ENV_FILE,override:true});
export interface Observation {kind:string;taxonomyId:string;actor:string;assertion:string;evidenceSpanIds:string[]}
export interface Checkpoint {afterIndex:number;requiredMin:string;maxAllowed:string;observations:Observation[];optionalObservations?:Observation[];observationsComplete?:boolean}
export interface Case {caseId:string;partition:string;synthetic:true;category:string;segments:InferenceSpanInput[];checkpoints:Checkpoint[]}
const order:Record<string,number>={INFO:0,CAUTION:1,WARNING:2,CRITICAL:3};
export const key=(f:{kind:string;taxonomyId:string;actor:string;assertion:string})=>[f.kind,f.taxonomyId,f.actor,f.assertion].join('|');
export function latestPrefix(c:Case,index:number){return [...new Map(c.segments.slice(0,index+1).map(s=>[s.spanId,s])).values()];}
export function payload(spans:InferenceSpanInput[],prior:ValidatedFinding[],memory:string,now:number,current?:InferenceSpanInput,summary?:unknown){
 const ordered=current?[...spans.filter(s=>s.spanId!==current.spanId),current]:spans;
 const selected=['M0','M4'].includes(memory)?ordered.slice(-1):memory==='M1'?spans:memory.startsWith('M2_')?spans.filter(s=>s.endMs>=now-Number(memory.slice(3))*1000||s.spanId===current?.spanId):memory==='M3'?ordered.slice(-1):ordered.slice(-2);
 const remembered=['M3','M5','M5_BASE'].includes(memory)?prior:[];
 const base=JSON.parse(buildCompactUserPayloadV2_1(selected,remembered));
 if(memory==='M4'&&summary)base.priorSummary=summary;
 if(['M3','M5'].includes(memory))base.st=remembered.filter(f=>f.status==='ACTIVE').slice(-64).map(f=>({fid:f.findingId,k:f.kind,id:f.taxonomyId,ac:f.actor,as:f.assertion,sup:f.observationSupport,status:f.status,ev:f.evidence.map(e=>({sp:e.spanId,rev:e.revision,t:[e.startMs,e.endMs],spk:e.speaker,q:e.quote})),at:f.observedAtMs}));
 return JSON.stringify(base);
}
export function score(candidates:ValidatedFinding[],cp:Checkpoint){
 const unique=[...new Map(candidates.map(f=>[key(f),f])).values()],gold=new Set(cp.observations.map(key)),optional=new Set((cp.optionalObservations??[]).map(key));
 const matched=unique.filter(f=>gold.has(key(f))),tp=matched.length;
 const optionalMatched=unique.filter(f=>optional.has(key(f))).length;
 const unsupported=unique.filter(f=>!gold.has(key(f))&&!optional.has(key(f))).map(f=>({key:key(f),evidence:f.evidence}));
 return {tp,gold:gold.size,predicted:unique.length,requiredRecall:gold.size?tp/gold.size:null,referencePrecision:unique.length?(tp+optionalMatched)/unique.length:null,unadjudicated:unsupported,annotationsComplete:cp.observationsComplete===true,
 evidenceAligned:matched.filter(f=>{const g=cp.observations.find(o=>key(o)===key(f))!;return f.evidence.every(e=>g.evidenceSpanIds.includes(e.spanId));}).length};
}
export function sourceManifest(){
 const files=[...['docs/04_vietnam_scam_knowledge_base.json'],...['data/research_dev.jsonl','data/research_eval.jsonl'].map(f=>'research/ai-engine/'+f),...['knowledge','prompts'].flatMap(dir=>fs.existsSync(path.join(research,dir))?fs.readdirSync(path.join(research,dir)).filter(f=>/\.(json|jsonl|txt)$/.test(f)).map(f=>'research/ai-engine/'+dir+'/'+f):[]),...fs.readdirSync(path.join(research,'scripts')).filter(f=>f.endsWith('.ts')).map(f=>'research/ai-engine/scripts/'+f),...fs.readdirSync(path.join(root,'feasibility-tests/src/ai-core')).filter(f=>f.endsWith('.ts')).map(f=>'feasibility-tests/src/ai-core/'+f)];
 return Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
}
const hash=(v:string|Buffer)=>crypto.createHash('sha256').update(v).digest('hex');
export async function main(){
 const args=process.argv.slice(2),arg=(name:string,fallback:string)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
 const dataset=arg('--dataset','research_dev'),configs=arg('--configs','K0:M5_BASE').split(','),limit=Number(arg('--case-limit','4')),cap=Number(arg('--request-cap','8')),mode=arg('--mode','semantic'),timeout=mode==='semantic'?12000:1940;
 if(cap>80||cap<1)throw Error('Request cap must be 1..80');
 if(dataset==='research_eval'&&!args.includes('--allow-eval'))throw Error('Sealed evaluation requires explicit freeze and --allow-eval');
 if(dataset==='research_eval'&&!fs.existsSync(path.join(research,'configs/selection_freeze.json')))throw Error('Selection not frozen');
 const freezeFile=path.join(research,'configs/selection_freeze.json');const frozen=dataset==='research_eval'?JSON.parse(fs.readFileSync(freezeFile,'utf8')):null;
 if(frozen&&(frozen.mode!==mode||JSON.stringify(frozen.configs)!==JSON.stringify(configs)||JSON.stringify(frozen.sourceSha256)!==JSON.stringify(sourceManifest())))throw Error('Frozen source/config mismatch');
 const datasetPath=path.join(research,'data',dataset+'.jsonl');if(frozen&&hash(fs.readFileSync(datasetPath))!==frozen.evalDatasetSha256)throw Error('Frozen evaluation dataset mismatch');const all:Case[]=fs.readFileSync(datasetPath,'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));const ids=arg('--case-ids','').split(',').filter(Boolean);const cases=(ids.length?all.filter(c=>ids.includes(c.caseId)):all).slice(0,limit);
 if(frozen&&JSON.stringify([...frozen.caseIds].sort())!==JSON.stringify(cases.map(c=>c.caseId).sort()))throw Error('Frozen evaluation subset mismatch');
 const sharedFile=arg('--shared-state','');const shared=sharedFile?JSON.parse(fs.readFileSync(sharedFile,'utf8')):null;
 const summaryFile=arg('--summary-state','');const summaries=summaryFile?JSON.parse(fs.readFileSync(summaryFile,'utf8')).summaries:{};
 if(cases.some(c=>!c.synthetic||c.segments.some(s=>!s.textRedacted||s.textRedacted.length>12000)))throw Error('Only bounded synthetic fixtures allowed');
 const knowledgePath=path.join(research,'knowledge/runtime_compact.json');const knowledge=fs.existsSync(knowledgePath)?JSON.parse(fs.readFileSync(knowledgePath,'utf8')):{};
 const playbookPath=path.join(research,'prompts/K3_development_playbook.txt');
 const knowledgeBlock=(k:string,spans:InferenceSpanInput[])=>{
  if(k==='K0')return '';
  if(k==='K1'||k==='K2'){if(typeof knowledge[k]!=='string')throw Error('Knowledge not prepared: '+k);return k==='K2'?knowledge.K1+'\n'+knowledge.K2:knowledge[k];}
  if(k==='K3'){if(!fs.existsSync(playbookPath))throw Error('Development playbook not frozen');return fs.readFileSync(playbookPath,'utf8');}
  if(k==='K5'){
   const cards=JSON.parse(fs.readFileSync(path.join(research,'knowledge/knowledge_cards.json'),'utf8')).cards;
   const ascii=spans.map(s=>s.textRedacted).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0111/g,'d').toLowerCase();
   const triggers:Record<string,RegExp>={KC_AUTH_MONEY:/cong an|canh sat|dieu tra|can bo|police/,KC_ISOLATION:/giu bi mat|dung hoi|khong hoi|ngat|xac minh/,KC_EMERGENCY:/benh vien|cap cuu|phau thuat|bac si/,KC_FAMILIAR:/anh em|nguoi nha|gia dinh|ba me/,KC_SCHOLARSHIP:/hoc bong|truong|nhap hoc/,KC_TASK_ADVANCE:/nhiem vu|don hang|nap|ung tien|viec lam/,KC_WITHDRAWAL:/rut tien|mo khoa|dong bang|doi soat/,KC_SECRET:/otp|mat khau|password|ma xac thuc/,KC_DEVICE:/ung dung|file|chia se|man hinh|screen|install/};
   return cards.filter((c:any)=>triggers[c.id]?.test(ascii)).slice(0,3).map((c:any)=>JSON.stringify({id:c.id,definition:c.definition,evidence:c.evidence_requirements,boundary:c.error_boundaries,uncertainty:c.uncertainty})).join('\n');
  }
  throw Error('Configuration not enabled: '+k);
 };
 const id=Date.now(),out=path.join(research,'results',`${arg('--label','pilot')}_${id}`),manifest=sourceManifest();
 const snapshot={head:require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root}).toString().trim(),node:process.version,sourceSha256:manifest,datasetSha256:hash(fs.readFileSync(datasetPath)),knowledgeSha256:fs.existsSync(knowledgePath)?hash(fs.readFileSync(knowledgePath)):null,model:'gemini-3.1-flash-lite',thinking:'minimal',temperature:0,maxOutputTokens:1536,timeoutMs:timeout,mode,configs,caseIds:cases.map(c=>c.caseId),selectionFreezeSha256:frozen?hash(fs.readFileSync(freezeFile)):null,datasetName:dataset,requestCap:cap,summaryStateSha256:summaryFile?hash(fs.readFileSync(summaryFile)):null,sharedStateSha256:sharedFile?hash(fs.readFileSync(sharedFile)):null,comparison:shared?'paired fixed baseline state':'sequential within-configuration state',synthetic:true,promptVersion:'compact-v2.1+research-v1',note:'No queue simulation in direct research runner. Full prompt-build/provider/validation/reduction/policy timed.'};
 fs.writeFileSync(out+'_manifest.json',JSON.stringify(snapshot,null,2));
 const prompts=Object.fromEntries(configs.map(c=>[c,SYSTEM_PROMPT_V2_1_COMPACT+'\n'+knowledgeBlock(c.split(':')[0],cases.flatMap(c=>c.segments))]));fs.writeFileSync(out+'_prompts.json',JSON.stringify(prompts,null,2));
 const kb=loadAndCompileKnowledgeBase('feasibility_seed',path.join(root,'feasibility-tests'));const states=new Map<string,AuthoritativeSessionStateManager>();const records:any[]=[];let abortReason:string|null=null;
 outer:for(const c of cases)for(const cp of c.checkpoints){
  const rotation=(records.length/Math.max(1,configs.length))%configs.length;const ordered=configs.slice(Math.floor(rotation)).concat(configs.slice(0,Math.floor(rotation)));
  for(const config of ordered){
   if(records.length>=cap){abortReason='REQUEST_CAP';break outer;}
   const [k,memory]=config.split(':'),stateKey=c.caseId+'|'+config;
   const manager=states.get(stateKey)??new AuthoritativeSessionStateManager(stateKey,kb);states.set(stateKey,manager);
   if(shared){const seed=shared.records.find((r:any)=>r.caseId===c.caseId&&r.checkpointIndex===cp.afterIndex);if(!seed)throw Error('Missing paired baseline checkpoint');manager.findings=structuredClone(seed.stateBefore);}
   const before=structuredClone(manager.findings),start=performance.now(),spans=latestPrefix(c,cp.afterIndex),now=Math.max(...spans.map(s=>s.endMs));
   const user=payload(spans,before,memory,now,c.segments[cp.afterIndex],summaries[c.caseId+'|'+cp.afterIndex]),system=SYSTEM_PROMPT_V2_1_COMPACT+'\n'+knowledgeBlock(k,spans),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
   let raw='',status:number|null=null,error:string|null=null,usage:any={},wire:any=null,val:any=null,decision:any=null,providerMs=0,finishReason:string|null=null;
   try{
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY??''},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:user}]}],generationConfig:{temperature:0,maxOutputTokens:1536,responseMimeType:'application/json',responseSchema:COMPACT_WIRE_SCHEMA_V2_1_JSON,thinkingConfig:{thinkingLevel:'minimal'}}}),signal:controller.signal});
    status=response.status;const data:any=await response.json();providerMs=performance.now()-start;usage=data.usageMetadata??{};
    if(!response.ok)error=data.error?.status??`HTTP_${status}`;
    else{finishReason=data.candidates?.[0]?.finishReason??null;raw=data.candidates?.[0]?.content?.parts?.map((p:any)=>p.text??'').join('')??'';
     if(finishReason==='MAX_TOKENS')error='OUTPUT_TRUNCATED';else {wire=parseAndExpandCompactWireV2_1(raw);if(!wire.wireValid)error='WIRE_INVALID';}
     if(wire?.canonicalJson){val=validateExtractionOutput({rawJsonText:wire.canonicalJson,authorizedSpans:spans,callId:stateKey,observedAtMs:now,stateVersion:manager.stateVersion+1,consentEpoch:1,sourcePath:'FAST_LLM'});
      if(!val.schemaValid||val.rejectedFindingCount||val.fabricatedEvidenceDetected||val.invalidSpanRefCount||val.quoteMismatchCount||val.parsedExtraction?.truncated)error='VALIDATION_DEGRADED';
      const target=['M0','M1','M4'].includes(memory)||memory.startsWith('M2_')?new AuthoritativeSessionStateManager(stateKey,kb):manager;
      if(!error)decision=target.commit({jobId:String(records.length),sourcePath:'FAST_LLM',jobConsentEpoch:1,inputWatermarkMs:now,baseStateVersion:target.stateVersion,validatedFindings:val.validatedFindings,updatedSpans:spans,modelUncertainties:val.parsedExtraction?.uncertainties}).decision;
     }
    }
   }catch(e:any){error=e.name==='AbortError'?'TIMEOUT':'NETWORK_ERROR';providerMs=performance.now()-start;}finally{clearTimeout(timer);}
   const fullMs=performance.now()-start,findings=error?[]:(['M0','M1','M4'].includes(memory)||memory.startsWith('M2_')?val?.validatedFindings??[]:manager.findings.filter(f=>f.status==='ACTIVE'));
   const metrics=score(findings,cp),withinRange=!!decision&&order[decision.riskLevel]>=order[cp.requiredMin]&&order[decision.riskLevel]<=order[cp.maxAllowed];
   records.push({caseId:c.caseId,category:c.category,config,summaryAvailable:memory==='M4'?!!summaries[c.caseId+'|'+cp.afterIndex]:null,summaryUpstreamFailure:memory==='M4'&&cp.afterIndex>c.checkpoints[0].afterIndex&&!summaries[c.caseId+'|'+cp.afterIndex],checkpointIndex:cp.afterIndex,inputPayload:JSON.parse(user),systemPrompt:system,promptSha256:hash(system),status,error,finishReason,rawResponse:raw,wireErrors:wire?.errors??[],canonical:wire?.canonicalJson?JSON.parse(wire.canonicalJson):null,validation:val,stateBefore:before,stateAfter:structuredClone(manager.findings),decision,providerMs,fullDecisionMs:fullMs,deadlinePass:!!decision&&fullMs<2000,timelySeverityCorrect:withinRange&&fullMs<2000,extractionMetrics:score(error?[]:val?.validatedFindings??[],cp),metrics,goldCheckpoint:cp,withinRange,usage,firstRequestInProcess:records.length===0});
   const sourceUnchanged=JSON.stringify(manifest)===JSON.stringify(sourceManifest())&&hash(fs.readFileSync(datasetPath))===snapshot.datasetSha256&&(!summaryFile||hash(fs.readFileSync(summaryFile))===snapshot.summaryStateSha256);
   fs.writeFileSync(out+'.json',JSON.stringify({snapshot,sourceUnchanged,abortReason,records},null,2));
   console.log(JSON.stringify({config,case:c.caseId,checkpoint:cp.afterIndex,status,error,risk:decision?.riskLevel,ms:Math.round(fullMs),requiredRecall:metrics.requiredRecall}));
   if(!sourceUnchanged)throw Error('Source changed during experiment');
   if(status===429||status===400||status===401||status===403){abortReason='PROVIDER_STOP_'+status;break outer;}
   await new Promise(r=>setTimeout(r,4500));
  }
 }
 fs.writeFileSync(out+'.json',JSON.stringify({snapshot,sourceUnchanged:JSON.stringify(manifest)===JSON.stringify(sourceManifest()),abortReason,records},null,2));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
