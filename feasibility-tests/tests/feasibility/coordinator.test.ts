import { it, expect, vi } from 'vitest';
import { StatefulHybridSessionCoordinator } from '../../benchmarks/ai_core/deadline_scheduler.js';
import { loadAndCompileKnowledgeBase } from '../../benchmarks/common/kb_compiler.js';
import type { SemanticExtractionRequest, SemanticExtractorAdapter } from '../../benchmarks/ai_core/interfaces.js';
const span = {spanId:'s',speaker:'REMOTE_PARTICIPANT' as const,startMs:0,endMs:100,revision:1,textRedacted:'hello'};
function setup(extract:SemanticExtractorAdapter['extract'], config={}) {
 return new StatefulHybridSessionCoordinator({callId:'secure',kb:loadAndCompileKnowledgeBase('feasibility_seed'),extractor:{adapterId:'fake',promptVersion:'fake',extract},config:{coalesceWindowMs:0,...config}});
}
it('requires both consents before buffering', async()=>{
 const extract=vi.fn(); const c=setup(extract);
 await expect(c.ingestSpan(span)).rejects.toThrow('Consent');
 c.grantConsent('PROTECTED_USER');
 await expect(c.ingestSpan(span)).rejects.toThrow('Consent');
 expect(c.allAuthorizedSpans.size).toBe(0); expect(extract).not.toHaveBeenCalled();
});
it('aborts in flight and delivers no decision after revocation',async()=>{
 let signal:AbortSignal|undefined;
 const c=setup(async(req)=>{signal=req.signal;return new Promise(()=>{});});
 c.grantConsent('PROTECTED_USER');c.grantConsent('REMOTE_PARTICIPANT');
 const result=c.ingestSpan(span);const assertion=expect(result).rejects.toThrow('Consent');
 c.revokeConsent();await assertion;expect(signal?.aborted).toBe(true);expect(c.metricsLog.length).toBe(0);
});
it('enforces deadline even when adapter never settles',async()=>{
 const c=setup(async()=>new Promise(()=>{}),{totalDecisionBudgetMs:80,minLlmTimeoutMs:1,postProcReserveMs:10});
 c.grantConsent('PROTECTED_USER');c.grantConsent('REMOTE_PARTICIPANT');
 const m=await c.ingestSpan(span);expect(m.usedDegradedFallback).toBe(true);expect(m.decision?.analysisStatus).toBe('DEGRADED');
});
it('bounds queued waiters and rejects stale revisions',async()=>{
 const c=setup(async()=>new Promise(()=>{}),{totalDecisionBudgetMs:100,minLlmTimeoutMs:1,postProcReserveMs:10});
 c.grantConsent('PROTECTED_USER');c.grantConsent('REMOTE_PARTICIPANT');
 const first=c.ingestSpan(span);
 await expect(c.ingestSpan(span)).rejects.toThrow('Stale');
 const pending=Array.from({length:128},(_,i)=>c.ingestSpan({...span,revision:i+2}));
 await expect(c.ingestSpan({...span,revision:200})).rejects.toThrow('overload');
 await Promise.all([first,...pending]);
 expect(c.allAuthorizedSpans.size).toBe(1);
});
it('isolates sessions during revocation',async()=>{
 const empty=async()=>({ok:true,httpStatus:200,timedOut:false,rateLimited:false,errorCode:null,wireValid:true,canonicalExtractionJson:JSON.stringify({findings:[],scenarioHypotheses:[],uncertainties:[],truncated:false}),retractedTargets:[],inputTokens:0,outputTokens:0,thoughtsTokens:0,providerLatencyMs:0});
 const a=setup(empty),b=setup(empty);
 for(const c of [a,b]){c.grantConsent('PROTECTED_USER');c.grantConsent('REMOTE_PARTICIPANT');}
 a.revokeConsent();expect((await b.ingestSpan(span)).decision).not.toBeNull();expect(a.allAuthorizedSpans.size).toBe(0);
});
