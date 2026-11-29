import fs from 'node:fs';
import { it, expect } from 'vitest';
import { validateExtractionOutput } from '../../benchmarks/common/validator.js';
import { evaluateDeterministicPolicy } from '../../benchmarks/common/policy_engine.js';
import { loadAndCompileKnowledgeBase } from '../../benchmarks/common/kb_compiler.js';
import { StatefulHybridSessionCoordinator } from '../../benchmarks/ai_core/deadline_scheduler.js';
const captured=JSON.parse(fs.readFileSync('reports/feasibility/raw/live_diagnosis_1795944888231.json','utf8'));
it('replays recorded successful synthetic outputs through current validation/policy',()=>{
 for(const r of captured.records.filter((r:any)=>r.provider.canonicalExtractionJson)){
  const val=validateExtractionOutput({rawJsonText:r.provider.canonicalExtractionJson,authorizedSpans:[r.referenceTranscript],callId:r.caseId,observedAtMs:r.referenceTranscript.endMs,stateVersion:1,consentEpoch:1,sourcePath:'FAST_LLM'});
  expect(val.errors).toEqual([]);
  const policy=evaluateDeterministicPolicy({callId:r.caseId,stateVersion:1,consentEpoch:1,findings:val.validatedFindings,analysisStatus:'OK',kb:loadAndCompileKnowledgeBase('feasibility_seed')});
  expect(policy.riskLevel).toBe(r.expected);
 }
});
it('reproduces recorded OTP response delay as degraded deadline, not false-safe or new critical',async()=>{
 const r=captured.records.find((r:any)=>r.caseId==='AUD_04_FAST_SPEECH_OTP'&&r.timeoutMs===10000);
 const coordinator=new StatefulHybridSessionCoordinator({callId:r.caseId,kb:loadAndCompileKnowledgeBase('feasibility_seed'),extractor:{adapterId:'recorded-delay',promptVersion:'recorded',extract:async()=>{await new Promise(resolve=>setTimeout(resolve,r.totalDecisionMs));return r.provider;}},config:{coalesceWindowMs:0,captureSyntheticDiagnostics:true}});
 coordinator.grantConsent('PROTECTED_USER');coordinator.grantConsent('REMOTE_PARTICIPANT');
 const m=await coordinator.ingestSpan(r.referenceTranscript);
 expect(m.usedDegradedFallback).toBe(true);expect(m.decision?.analysisStatus).toBe('DEGRADED');expect(m.decision?.riskLevel).not.toBe('CRITICAL');
 expect(m.diagnosticTrace?.usedDegradedFallback).toBe(true);
});
