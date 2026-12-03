import { AnalysisStatus, InferenceSpanInput, PolicyDecision, Severity, ValidatedFinding, severityAtLeast, SEVERITY_ORDER } from './contracts.js';
import { CompiledKnowledgeBase } from './kb_compiler.js';
import { evaluateDeterministicPolicy } from './policy_engine.js';
export interface ReducerCommitEnvelope {
  jobId: string;
  sourcePath: 'DETERMINISTIC' | 'FAST_LLM' | 'DEEP_LLM' | 'SAFE_DEGRADED_FALLBACK';
  jobConsentEpoch: number;
  inputWatermarkMs: number;
  baseStateVersion: number;
  validatedFindings: ValidatedFinding[];
  retractedSpanIds?: string[];
  updatedSpans?: InferenceSpanInput[];
  modelUncertainties?: string[];
  analysisDegraded?: boolean;
}

export interface ReducedSessionCommit {
  stateVersion: number;
  consentEpoch: number;
  modelUncertainties?: string[];
}

export class AuthoritativeSessionStateManager {
  public readonly callId: string;
  public consentEpoch = 1;
  public protectionActive = true;
  public stateVersion = 0;
  public highWatermarkMs = 0;
  public analysisStatus: AnalysisStatus = 'OK';
  public findings: ValidatedFinding[] = [];
  public emittedAlerts: {
    decisionId: string;
    emittedAtWatermarkMs: number;
    riskLevel: Severity;
    reasonKey: string;
  }[] = [];
  public rejectedStaleOrRevokedCommits = 0;
  public suppressedDuplicateAlerts = 0;

  private kb: CompiledKnowledgeBase;
  private latestRevisions = new Map<string, number>();

  constructor(callId: string, kb: CompiledKnowledgeBase) {
    this.callId = callId;
    this.kb = kb;
  }

  public revokeConsent(): void {
    this.consentEpoch += 1;
    this.protectionActive = false;
    // Purge transient session findings immediately per SU01 §7.6
    this.findings = [];
    this.latestRevisions.clear();
    this.emittedAlerts = [];
    this.stateVersion += 1;
  }

  /**
   * Single-writer commit barrier (§9.2):
   * - Rejects late outputs from an older `consentEpoch` or inactive protection.
   * - Merges valid findings additively without letting a slower Deep job overwrite
   *   newer Fast findings created at a higher watermark!
   * - Applies explicit corrections/retractions when supported by newer NEGATED spans.
   */
  public commit(env: ReducerCommitEnvelope): {
    accepted: boolean;
    decision: PolicyDecision | null;
    alertEmitted: boolean;
  } {
    const reduced = this.reduce(env);
    return reduced
      ? this.evaluateCommit(reduced)
      : { accepted: false, decision: null, alertEmitted: false };
  }

  /** Apply validated findings to the sole session owner before graph policy evaluation. */
  public reduce(env: ReducerCommitEnvelope): ReducedSessionCommit | null {
    if (!this.protectionActive || env.jobConsentEpoch !== this.consentEpoch) {
      this.rejectedStaleOrRevokedCommits += 1;
      return null;
    }

    for (const sp of env.updatedSpans ?? []) {
      this.latestRevisions.set(sp.spanId, Math.max(this.latestRevisions.get(sp.spanId) ?? 0, sp.revision));
    }
    env = {...env, validatedFindings: env.validatedFindings.filter(f =>
      f.evidence.every(e => e.revision >= (this.latestRevisions.get(e.spanId) ?? 0)))};
    if (this.findings.length + env.validatedFindings.length > 2048) {
      this.analysisStatus = 'DEGRADED';
      env = {...env, validatedFindings: [], analysisDegraded: true};
    }
    // If a Deep job computed on an older watermark arrives after newer turns, we STILL reject
    // any attempt to clear state; we only merge supported non-duplicate findings or explicit retractions.
    this.stateVersion += 1;
    if (env.inputWatermarkMs > this.highWatermarkMs) {
      this.highWatermarkMs = env.inputWatermarkMs;
    }
    if (env.analysisDegraded) {
      this.analysisStatus = 'DEGRADED';
    } else if (env.sourcePath === 'FAST_LLM' && this.analysisStatus === 'DEGRADED') {
      // Recover analysis status once a fresh authorized LLM extraction succeeds
      this.analysisStatus = 'OK';
    }

    // 1. Handle delayed STT transcript revisions: if a span's revision increased (e.g., rev 1 -> rev 2),
    // retract prior findings anchored solely to the superseded revision of that spanId.
    if (env.updatedSpans && env.updatedSpans.length > 0) {
      const revMap = new Map<string, number>();
      for (const sp of env.updatedSpans) {
        revMap.set(sp.spanId, sp.revision);
      }
      for (const existing of this.findings) {
        if (existing.status !== 'ACTIVE') continue;
        const allSuperseded =
          existing.evidence.length > 0 &&
          existing.evidence.every((ev) => {
            const latestRev = this.latestRevisions.get(ev.spanId);
            return latestRev !== undefined && latestRev > ev.revision;
          });
        if (allSuperseded) {
          existing.status = 'RETRACTED';
        }
      }
    }

    // 2. Handle explicit findingId/spanId retractions (`ret`) or NEGATED corrections of an earlier DIRECT claim/tactic/action
    // Only a newer, grounded correction by the same actor can clear a target.
    // Unattached model target lists and generic negated reminders cannot clear state.
    for (const nf of env.validatedFindings) {
      if (nf.assertion !== 'NEGATED' || nf.observationSupport !== 'SUPPORTED') continue;
      const targets = new Set(nf.retractsTargets ?? []);
      for (const existing of this.findings) {
        if (existing.status !== 'ACTIVE' || existing.actor !== nf.actor ||
            existing.kind !== nf.kind || existing.taxonomyId !== nf.taxonomyId ||
            existing.observedAtMs >= nf.observedAtMs) continue;
        const newerSameSpeaker = nf.evidence.some(n => existing.evidence.some(e =>
          n.speaker === e.speaker && n.startMs >= e.endMs));
        if (newerSameSpeaker && (targets.has(existing.findingId) ||
            existing.evidence.every(e => targets.has(e.spanId)))) existing.status = 'RETRACTED';
      }
    }

    // Deduplicate and append new active findings
    for (const nf of env.validatedFindings) {
      const duplicate = this.findings.some(
        (ef) =>
          ef.status === 'ACTIVE' &&
          ef.kind === nf.kind &&
          ef.taxonomyId === nf.taxonomyId &&
          ef.actor === nf.actor &&
          ef.assertion === nf.assertion &&
          ef.observationSupport === nf.observationSupport &&
          ef.sourcePath === nf.sourcePath &&
          nf.evidence.every((e2) => ef.evidence.some((e1) => e1.spanId === e2.spanId && e1.revision === e2.revision))
      );
      if (!duplicate) {
        this.findings.push({
          ...nf,
          stateVersion: this.stateVersion,
          consentEpoch: this.consentEpoch,
        });
      }
    }

    return {
      stateVersion: this.stateVersion,
      consentEpoch: this.consentEpoch,
      modelUncertainties: env.modelUncertainties,
    };
  }

  /** Fence asynchronous graph transitions while preserving synchronous commit callers. */
  public evaluateCommit(reduced: ReducedSessionCommit): {
    accepted: boolean;
    decision: PolicyDecision | null;
    alertEmitted: boolean;
  } {
    if (
      !this.protectionActive ||
      reduced.consentEpoch !== this.consentEpoch ||
      reduced.stateVersion !== this.stateVersion
    ) {
      this.rejectedStaleOrRevokedCommits += 1;
      return { accepted: false, decision: null, alertEmitted: false };
    }
    const decision = evaluateDeterministicPolicy({
      callId: this.callId,
      stateVersion: this.stateVersion,
      consentEpoch: this.consentEpoch,
      findings: this.findings,
      analysisStatus: this.analysisStatus,
      kb: this.kb,
      modelUncertainties: reduced.modelUncertainties,
    });

    // Duplicate alert suppression (§4 UC01 AC6 & §9.2):
    // Emit alert only if WARNING/CRITICAL/CAUTION escalates above prior max risk OR introduces new reason code at higher severity.
    let alertEmitted = false;
    if (severityAtLeast(decision.riskLevel, 'CAUTION')) {
      const lastAlert = this.emittedAlerts[this.emittedAlerts.length - 1];
      const reasonKey = `${decision.riskLevel}:${decision.reasonCodes.join(',')}`;
      if (!lastAlert) {
        alertEmitted = true;
      } else if (SEVERITY_ORDER[decision.riskLevel] > SEVERITY_ORDER[lastAlert.riskLevel]) {
        alertEmitted = true;
      } else if (lastAlert.reasonKey === reasonKey || SEVERITY_ORDER[decision.riskLevel] <= SEVERITY_ORDER[lastAlert.riskLevel]) {
        this.suppressedDuplicateAlerts += 1;
      }

      if (alertEmitted) {
        this.emittedAlerts.push({
          decisionId: decision.decisionId,
          emittedAtWatermarkMs: this.highWatermarkMs,
          riskLevel: decision.riskLevel,
          reasonKey,
        });
      }
    }

    return { accepted: true, decision, alertEmitted };
  }
}
