import { StatefulHybridSessionCoordinator, DeadlineCoordinatorConfig } from './deadline_scheduler.js';
import { SemanticExtractorAdapter } from './interfaces.js';
import { CompiledKnowledgeBase } from './kb_compiler.js';
import { InferenceSpanInput, PolicyDecision, SpeakerRole } from './contracts.js';
import { evaluateDeterministicPolicy } from './policy_engine.js';
import { redactAndNormalizeVietnamese } from './validator.js';

export type ProtectionStatus = 'AWAITING_CONSENT' | 'ACTIVE' | 'LIMITED' | 'WITHDRAWN' | 'TERMINATED' | 'UNAVAILABLE';
export interface RiskEvent { stage: 'IMMEDIATE_VALIDATED_STATE' | 'SEMANTIC' | 'LIMITED_PROTECTION'; decision: PolicyDecision }
export interface ProtectedUserPort {
  getStatus(): ProtectionStatus;
  subscribeRisk(listener: (event: RiskEvent) => void): () => void;
  subscribeStatus(listener: (status: ProtectionStatus) => void): () => void;
  getEvidence(): PolicyDecision['evidenceRefs'];
}
/** Trusted server capability. Never serialize or expose this object to a participant. */
export interface SessionControl {
  grantConsent(role: Exclude<SpeakerRole, 'UNKNOWN'>): void;
  withdrawConsent(): void;
  markUnavailable(): void;
  ingestTranscript(span: InferenceSpanInput): Promise<void>;
  terminate(): void;
  deleteTemporaryState(): void;
}
/** One call, one owner. App authenticates track roles and owns transport separately. */
export function createAiSession(params: {
  callId: string; knowledge: CompiledKnowledgeBase; extractor: SemanticExtractorAdapter;
  scheduling?: Partial<DeadlineCoordinatorConfig>;
}): { control: SessionControl; protectedUser: ProtectedUserPort } {
  const coordinator = new StatefulHybridSessionCoordinator({callId:params.callId,kb:params.knowledge,extractor:params.extractor,
    config:{...params.scheduling,captureSyntheticDiagnostics:false}});
  let status: ProtectionStatus = 'AWAITING_CONSENT';
  let last: PolicyDecision | null = null;
  const latestRevisions=new Map<string,number>();
  const admittedRevisions=new Map<string,number>();
  const current=(decision: PolicyDecision)=>decision.evidenceRefs.every(e=>e.revision>=(latestRevisions.get(e.spanId)??0));
  const risks = new Set<(event: RiskEvent)=>void>();
  const statuses = new Set<(status: ProtectionStatus)=>void>();
  const authorized = () => coordinator.stateManager.protectionActive && status !== 'TERMINATED' && status !== 'WITHDRAWN';
  const notify = (next: ProtectionStatus) => {status=next;for(const listener of [...statuses]){if(status!==next)break;try{listener(next);}catch{/* Subscriber failures cannot break authorization. */}}};
  const deliver = (event: RiskEvent) => {
    if(!authorized()||!current(event.decision))return;
    last=structuredClone(event.decision);
    for(const listener of [...risks]){if(!authorized()||!current(event.decision))break;try{listener(structuredClone(event));}catch{/* Isolate subscribers. */}}
  };
  const purge = (next:'WITHDRAWN'|'TERMINATED'|'UNAVAILABLE') => {if(status==='TERMINATED')return;latestRevisions.clear();admittedRevisions.clear();coordinator.revokeConsent();last=null;risks.clear();notify(next);if(next==='TERMINATED')statuses.clear();};
  return {
    control: {
      grantConsent(role) {if(status==='WITHDRAWN'||status==='TERMINATED'||status==='UNAVAILABLE')throw new Error('Session invalidated');coordinator.grantConsent(role);if(coordinator.stateManager.protectionActive)notify('ACTIVE');},
      withdrawConsent(){purge('WITHDRAWN');},markUnavailable(){purge('UNAVAILABLE');},
      async ingestTranscript(span) {
        if(!authorized())throw new Error('Consent inactive');
        if(latestRevisions.size>=8448&&!latestRevisions.has(span.spanId)){notify('LIMITED');throw new Error('Session capacity exhausted');}
        const latest=latestRevisions.get(span.spanId)??0;
        if(span.revision<latest||span.revision<=(admittedRevisions.get(span.spanId)??0))throw new Error('Stale transcript revision');
        latestRevisions.set(span.spanId,span.revision);
        // No new lexical rule is trusted for immediate CRITICAL. Only previously validated state.
        const immediateFindings=coordinator.stateManager.findings.filter(f=>f.status==='ACTIVE' && f.evidence.every(e=>e.revision>=(latestRevisions.get(e.spanId)??0)));
        if(last?.evidenceRefs.some(e=>e.spanId===span.spanId && e.revision<span.revision))last=null;
        if(immediateFindings.length){
          const decision=evaluateDeterministicPolicy({callId:params.callId,stateVersion:coordinator.stateManager.stateVersion,consentEpoch:coordinator.stateManager.consentEpoch,
            findings:immediateFindings,analysisStatus:coordinator.stateManager.analysisStatus,kb:params.knowledge});
          deliver({stage:'IMMEDIATE_VALIDATED_STATE',decision});
        }
        if(!authorized())throw new Error('Consent revoked');
        try {
          const pending=coordinator.ingestSpan({...span,textRedacted:redactAndNormalizeVietnamese(span.textRedacted).textRedacted});
          if(coordinator.allAuthorizedSpans.get(span.spanId)?.revision===span.revision)admittedRevisions.set(span.spanId,span.revision);
          const metrics=await pending;
          if(!authorized())return;
          const limited=metrics.usedDegradedFallback||metrics.decision?.analysisStatus!=='OK';
          notify(limited?'LIMITED':'ACTIVE');
          if(metrics.decision)deliver({stage:limited?'LIMITED_PROTECTION':'SEMANTIC',decision:metrics.decision});
        } catch(error) {if(authorized())notify('LIMITED');throw error;}
      },
      terminate(){purge('TERMINATED');},deleteTemporaryState(){purge('TERMINATED');},
    },
    protectedUser: {
      getStatus:()=>status,
      subscribeRisk(listener){if(status==='TERMINATED'||status==='WITHDRAWN'||status==='UNAVAILABLE')throw new Error('Session invalidated');risks.add(listener);return()=>{risks.delete(listener);};},
      subscribeStatus(listener){if(status==='TERMINATED')throw new Error('Session terminated');statuses.add(listener);return()=>{statuses.delete(listener);};},
      getEvidence(){if(!authorized()||last&&!current(last))return [];return structuredClone(last?.evidenceRefs??[]);},
    },
  };
}
