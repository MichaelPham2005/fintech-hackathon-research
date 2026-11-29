import { it, expect } from 'vitest';
import { createAiSession } from '../../src/ai-core/index.js';
import { loadAndCompileKnowledgeBase } from '../../src/ai-core/kb_compiler.js';
import type { SemanticExtractorAdapter } from '../../src/ai-core/interfaces.js';
const span={spanId:'one',speaker:'REMOTE_PARTICIPANT' as const,startMs:0,endMs:100,revision:1,textRedacted:'Doc ma OTP cho toi'};
const good:SemanticExtractorAdapter={adapterId:'mock',promptVersion:'test',async extract(){return {ok:true,httpStatus:200,timedOut:false,rateLimited:false,errorCode:null,wireValid:true,canonicalExtractionJson:JSON.stringify({findings:[{kind:'ACTION',taxonomyId:'DISCLOSE_SECRET',actor:'REMOTE_PARTICIPANT',assertion:'DIRECT',observationSupport:'SUPPORTED',evidence:[{spanId:span.spanId,quote:span.textRedacted}]}],scenarioHypotheses:[],uncertainties:[],truncated:false}),retractedTargets:[],inputTokens:0,outputTokens:0,thoughtsTokens:0,providerLatencyMs:0};}};
function make(extractor=good){return createAiSession({callId:'integration',knowledge:loadAndCompileKnowledgeBase('feasibility_seed'),extractor,scheduling:{coalesceWindowMs:0}});}
it('requires both grants, privately delivers grounded risk, purges on termination',async()=>{
 const {control,protectedUser}=make();const events:any[]=[];protectedUser.subscribeRisk(e=>events.push(e));
 await expect(control.ingestTranscript(span)).rejects.toThrow('Consent');control.grantConsent('PROTECTED_USER');await expect(control.ingestTranscript(span)).rejects.toThrow('Consent');
 control.grantConsent('REMOTE_PARTICIPANT');await control.ingestTranscript(span);
 expect(events[0].stage).toBe('SEMANTIC');expect(events[0].decision.riskLevel).toBe('CRITICAL');expect(protectedUser.getEvidence()).toHaveLength(1);
 expect('subscribeRisk' in control).toBe(false);
 const evidence=protectedUser.getEvidence();evidence.length=0;expect(protectedUser.getEvidence()).toHaveLength(1);
 control.terminate();expect(protectedUser.getEvidence()).toEqual([]);expect(protectedUser.getStatus()).toBe('TERMINATED');await expect(control.ingestTranscript(span)).rejects.toThrow('Consent');
});
it('revocation in one subscriber stops subsequent private deliveries',async()=>{
 const {control,protectedUser}=make();let delivered=0;
 protectedUser.subscribeRisk(()=>control.withdrawConsent());protectedUser.subscribeRisk(()=>delivered++);
 control.grantConsent('PROTECTED_USER');control.grantConsent('REMOTE_PARTICIPANT');await control.ingestTranscript(span);
 expect(delivered).toBe(0);expect(protectedUser.getStatus()).toBe('WITHDRAWN');expect(protectedUser.getEvidence()).toEqual([]);
});
it('does not repeat superseded warning during revision assessment',async()=>{
 const {control,protectedUser}=make();const stages:string[]=[];protectedUser.subscribeRisk(e=>stages.push(e.stage));
 control.grantConsent('PROTECTED_USER');control.grantConsent('REMOTE_PARTICIPANT');await control.ingestTranscript(span);stages.length=0;
 await control.ingestTranscript({...span,revision:2});expect(stages).not.toContain('IMMEDIATE_VALIDATED_STATE');
});
it('does not notify ACTIVE after reentrant termination',()=>{
 const {control,protectedUser}=make();const seen:string[]=[];
 protectedUser.subscribeStatus(s=>{if(s==='ACTIVE')control.terminate();});protectedUser.subscribeStatus(s=>seen.push(s));
 control.grantConsent('PROTECTED_USER');control.grantConsent('REMOTE_PARTICIPANT');expect(seen).toEqual(['TERMINATED']);
});
it('rejects superseded evidence returning from an older in-flight job',async()=>{
 let release!:(value:Awaited<ReturnType<SemanticExtractorAdapter['extract']>>)=>void;let calls=0;
 const initial=await good.extract({callId:'test',consentEpoch:1,recentSpans:[],priorActiveFindings:[],timeoutMs:2000});
 const empty={...initial,canonicalExtractionJson:JSON.stringify({findings:[],scenarioHypotheses:[],uncertainties:[],truncated:false})};
 const extractor:SemanticExtractorAdapter={adapterId:'delayed',promptVersion:'test',async extract(){calls++;if(calls===1)return initial;if(calls===2)return new Promise(resolve=>{release=resolve;});return empty;}};
 const {control,protectedUser}=make(extractor);let revised=false;let stale=0;
 protectedUser.subscribeRisk(e=>{if(revised&&e.decision.evidenceRefs.some(r=>r.spanId===span.spanId&&r.revision===1))stale++;});
 control.grantConsent('PROTECTED_USER');control.grantConsent('REMOTE_PARTICIPANT');await control.ingestTranscript(span);
 const second=control.ingestTranscript({...span,spanId:'second',startMs:110,endMs:120});
 revised=true;const revision=control.ingestTranscript({...span,revision:2,textRedacted:'Khong doc ma OTP cho ai'});
 release(empty);await Promise.all([second,revision]);expect(stale).toBe(0);
});
it('marks STT/service unavailability without owning ordinary call transport',async()=>{
 const {control,protectedUser}=make();control.grantConsent('PROTECTED_USER');control.grantConsent('REMOTE_PARTICIPANT');
 control.markUnavailable();expect(protectedUser.getStatus()).toBe('UNAVAILABLE');expect(protectedUser.getEvidence()).toEqual([]);
 await expect(control.ingestTranscript(span)).rejects.toThrow('Consent');
});
it('permits retry after bounded queue rejects an unadmitted span',async()=>{
 let release!:(value:Awaited<ReturnType<SemanticExtractorAdapter['extract']>>)=>void;let calls=0;
 const initial=await good.extract({callId:'test',consentEpoch:1,recentSpans:[],priorActiveFindings:[],timeoutMs:2000});
 const empty={...initial,canonicalExtractionJson:JSON.stringify({findings:[],scenarioHypotheses:[],uncertainties:[],truncated:false})};
 const extractor:SemanticExtractorAdapter={adapterId:'overload',promptVersion:'test',async extract(){if(++calls===1)return new Promise(resolve=>{release=resolve;});return empty;}};
 const {control}=make(extractor);control.grantConsent('PROTECTED_USER');control.grantConsent('REMOTE_PARTICIPANT');
 const work=[control.ingestTranscript(span),...Array.from({length:32},(_,i)=>control.ingestTranscript({...span,spanId:'queued'+i}))];
 const overflow={...span,spanId:'overflow'};
 await expect(control.ingestTranscript(overflow)).rejects.toThrow('overload');release(empty);await Promise.all(work);
 await expect(control.ingestTranscript(overflow)).resolves.toBeUndefined();
});
