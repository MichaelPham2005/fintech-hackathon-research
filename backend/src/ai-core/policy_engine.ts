import {
  ActionId,
  AnalysisStatus,
  ClaimId,
  InterventionId,
  ObservedStage,
  PolicyDecision,
  ScenarioId,
  Severity,
  TacticId,
  ValidatedEvidenceRef,
  ValidatedFinding,
} from './contracts.js';
import {
  CompiledKnowledgeBase,
  SCENARIO_TO_FAMILY_MAP,
  selectRelevantKnowledgeFacts,
} from './kb_compiler.js';

// ============================================================================
// CallShield VN Deterministic Policy Engine & State Reducer (v1.0-feasibility)
// Strictly implements Product Use Cases v2.1 §4, §6, §9.2 & Architecture §7:
// - Never delegates final severity or official contacts to the LLM.
// - Never treats NEGATED, REPORTED, CORRECTED, or RETRACTED findings as direct triggers.
// - Preserves emergency medical care in SC02 (never advises delaying care).
// - Distinguishes service outage (DEGRADED/UNAVAILABLE) from INFO.
// ============================================================================

export const POLICY_VERSION = 'callshield-policy-v1.0-feasibility';

const HIGH_RISK_ACTIONS = new Set<ActionId>([
  'TRANSFER',
  'DEPOSIT_OR_ADVANCE',
  'DISCLOSE_SECRET',
  'INSTALL_APP',
  'SHARE_SCREEN',
]);

const COERCIVE_TACTICS = new Set<TacticId>([
  'THREAT',
  'ISOLATION',
  'VERIFICATION_OBSTRUCTION',
  'PRESSURE',
]);

const ALL_MANIPULATION_TACTICS = new Set<TacticId>([
  'URGENCY',
  'PRESSURE',
  'THREAT',
  'ISOLATION',
  'UNVERIFIED_BENEFIT',
  'FINANCIAL_CONDITION',
  'VERIFICATION_OBSTRUCTION',
]);

const SENSITIVE_CLAIMS = new Set<ClaimId>([
  'AUTHORITY_CLAIM',
  'LEGAL_CASE_CLAIM',
  'MEDICAL_EVENT_CLAIM',
  'FAMILY_CLAIM',
  'SCHOOL_OR_HOSPITAL_CLAIM',
  'SCHOLARSHIP_OFFER',
  'JOB_OFFER',
  'REWARD_CLAIM',
  'WITHDRAWAL_ISSUE_CLAIM',
  'SERVICE_PROVIDER_CLAIM',
]);

export function inferScenariosFromFindings(findings: ValidatedFinding[]): ScenarioId[] {
  const active = findings.filter(
    (f) => f.status === 'ACTIVE' && (f.assertion === 'DIRECT' || f.assertion === 'UNCERTAIN')
  );
  const claims = new Set(active.filter((f) => f.kind === 'CLAIM').map((f) => f.taxonomyId));
  const actions = new Set(active.filter((f) => f.kind === 'ACTION').map((f) => f.taxonomyId));
  const scenarios = new Set<ScenarioId>();

  if (claims.has('AUTHORITY_CLAIM') || claims.has('LEGAL_CASE_CLAIM')) scenarios.add('SC01');
  if (claims.has('MEDICAL_EVENT_CLAIM') || claims.has('SCHOOL_OR_HOSPITAL_CLAIM')) {
    scenarios.add('SC02');
  }
  if (claims.has('FAMILY_CLAIM') && !claims.has('MEDICAL_EVENT_CLAIM')) {
    scenarios.add('SC03');
  } else if (claims.has('FAMILY_CLAIM') && claims.has('MEDICAL_EVENT_CLAIM')) {
    scenarios.add('SC02');
    scenarios.add('SC03');
  }
  if (claims.has('SCHOLARSHIP_OFFER')) scenarios.add('SC04');
  if (
    claims.has('JOB_OFFER') ||
    claims.has('REWARD_CLAIM') ||
    claims.has('WITHDRAWAL_ISSUE_CLAIM') ||
    actions.has('DEPOSIT_OR_ADVANCE')
  ) {
    scenarios.add('SC05');
  }

  return scenarios.size > 0 ? Array.from(scenarios) : ['UNKNOWN'];
}

export function deriveObservedStage(findings: ValidatedFinding[]): ObservedStage {
  const active = findings.filter((f) => f.status === 'ACTIVE');
  if (active.length === 0) return 'CONTACT';
  if (
    active.some(
      (f) =>
        f.actor === 'PROTECTED_USER' &&
        f.kind === 'ACTION' &&
        f.taxonomyId === 'VERIFY_INDEPENDENTLY' &&
        f.assertion === 'DIRECT'
    )
  ) {
    return 'RESOLUTION';
  }
  if (
    active.some(
      (f) =>
        f.actor === 'REMOTE_PARTICIPANT' &&
        f.kind === 'ACTION' &&
        f.assertion === 'DIRECT' &&
        f.taxonomyId !== 'VERIFY_INDEPENDENTLY'
    )
  ) {
    return 'ACTION_REQUEST';
  }
  if (active.some((f) => f.kind === 'TACTIC' && f.assertion === 'DIRECT')) {
    return 'PRESSURE_OR_INDUCEMENT';
  }
  if (active.some((f) => f.kind === 'CLAIM' && f.assertion === 'DIRECT')) {
    return 'CONTEXT_ESTABLISHED';
  }
  return 'UNKNOWN';
}

function selectPlaybookId(scenarios: ScenarioId[], userReportedPriorHarm: boolean): string {
  if (userReportedPriorHarm) return 'PB_RECOVERY';
  const primary = scenarios[0] ?? 'UNKNOWN';
  switch (primary) {
    case 'SC01':
      return 'PB_AUTHORITY';
    case 'SC02':
      return 'PB_EMERGENCY';
    case 'SC03':
      return 'PB_TRUST';
    case 'SC04':
      return 'PB_OPPORTUNITY';
    case 'SC05':
      return 'PB_REWARD';
    default:
      return 'PB_GENERIC';
  }
}

export function evaluateDeterministicPolicy(params: {
  callId: string;
  stateVersion: number;
  consentEpoch: number;
  findings: ValidatedFinding[];
  analysisStatus: AnalysisStatus;
  kb: CompiledKnowledgeBase;
  modelUncertainties?: string[];
  previousMaxRisk?: Severity;
}): PolicyDecision {
  const {
    callId,
    stateVersion,
    consentEpoch,
    findings,
    analysisStatus,
    kb,
    modelUncertainties = [],
  } = params;

  // Only non-fallback SUPPORTED findings can establish CRITICAL severity.
  // Degraded fallback findings (emitted when LLM times out/429s) or AMBIGUOUS findings
  // may establish at most WARNING or CAUTION, while previously validated LLM findings remain preserved.
  const activeDirectRemote = findings.filter(
    (f) =>
      f.status === 'ACTIVE' &&
      f.actor === 'REMOTE_PARTICIPANT' &&
      f.assertion === 'DIRECT' &&
      f.observationSupport === 'SUPPORTED' &&
      f.sourcePath !== 'SAFE_DEGRADED_FALLBACK'
  );

  const activeWarningEligibleRemote = findings.filter(
    (f) =>
      f.status === 'ACTIVE' &&
      f.actor === 'REMOTE_PARTICIPANT' &&
      f.assertion === 'DIRECT' &&
      (f.observationSupport === 'SUPPORTED' || f.observationSupport === 'AMBIGUOUS')
  );

  const activeSupportedOrAmbiguousRemote = findings.filter(
    (f) =>
      f.status === 'ACTIVE' &&
      f.actor === 'REMOTE_PARTICIPANT' &&
      (f.assertion === 'DIRECT' || f.assertion === 'UNCERTAIN') &&
      (f.observationSupport === 'SUPPORTED' || f.observationSupport === 'AMBIGUOUS')
  );

  const directClaims = new Set<ClaimId>(
    activeDirectRemote.filter((f) => f.kind === 'CLAIM').map((f) => f.taxonomyId as ClaimId)
  );
  const directTactics = new Set<TacticId>(
    activeDirectRemote.filter((f) => f.kind === 'TACTIC').map((f) => f.taxonomyId as TacticId)
  );
  const directActions = new Set<ActionId>(
    activeDirectRemote.filter((f) => f.kind === 'ACTION').map((f) => f.taxonomyId as ActionId)
  );

  const warnClaims = new Set<ClaimId>(
    activeWarningEligibleRemote.filter((f) => f.kind === 'CLAIM').map((f) => f.taxonomyId as ClaimId)
  );
  const warnTactics = new Set<TacticId>(
    activeWarningEligibleRemote.filter((f) => f.kind === 'TACTIC').map((f) => f.taxonomyId as TacticId)
  );
  const warnActions = new Set<ActionId>(
    activeWarningEligibleRemote.filter((f) => f.kind === 'ACTION').map((f) => f.taxonomyId as ActionId)
  );

  const hasCoercion = Array.from(directTactics).some((t) => COERCIVE_TACTICS.has(t));
  const hasAnyTactic = Array.from(directTactics).some((t) => ALL_MANIPULATION_TACTICS.has(t));
  const hasHighRiskAction = Array.from(directActions).some((a) => HIGH_RISK_ACTIONS.has(a));
  const hasSecretRequest = directActions.has('DISCLOSE_SECRET');
  const hasRemoteControlRequest =
    directActions.has('INSTALL_APP') || directActions.has('SHARE_SCREEN');
  const hasFinancialExtraction =
    directActions.has('TRANSFER') || directActions.has('DEPOSIT_OR_ADVANCE');
  const hasSensitiveClaim = Array.from(directClaims).some((c) => SENSITIVE_CLAIMS.has(c));
  const callerEncouragesIndependentVerify = warnActions.has('VERIFY_INDEPENDENTLY');

  const warnHasCoercion = Array.from(warnTactics).some((t) => COERCIVE_TACTICS.has(t));
  const warnHasAnyTactic = Array.from(warnTactics).some((t) => ALL_MANIPULATION_TACTICS.has(t));
  const warnHasHighRiskAction = Array.from(warnActions).some((a) => HIGH_RISK_ACTIONS.has(a));
  const warnHasSensitiveClaim = Array.from(warnClaims).some((c) => SENSITIVE_CLAIMS.has(c));

  const userReportedPriorHarm = findings.some(
    (f) =>
      f.status === 'ACTIVE' &&
      f.actor === 'PROTECTED_USER' &&
      f.assertion === 'REPORTED' &&
      f.kind === 'ACTION' &&
      (f.taxonomyId === 'TRANSFER' ||
        f.taxonomyId === 'DEPOSIT_OR_ADVANCE' ||
        f.taxonomyId === 'DISCLOSE_SECRET')
  );

  let riskLevel: Severity = 'INFO';
  let intervention: InterventionId = 'NONE';
  const reasonCodes: string[] = [];

  // Rule C1: Direct request for authentication secret (OTP/password) from unverified remote party
  if (hasSecretRequest) {
    riskLevel = 'CRITICAL';
    intervention = 'END_AND_VERIFY';
    reasonCodes.push('RULE_CRIT_SECRET_DISCLOSURE_REQUEST');
  }
  // Rule C2: High-risk action (transfer / deposit / app install / screen share) + coercion/isolation/obstruction/threat
  else if (hasHighRiskAction && hasCoercion) {
    riskLevel = 'CRITICAL';
    intervention = 'END_AND_VERIFY';
    reasonCodes.push('RULE_CRIT_COERCION_PLUS_HIGH_RISK_ACTION');
  }
  // Rule C3: Authority/Legal accusation + financial or remote-control request
  else if (
    (directClaims.has('AUTHORITY_CLAIM') || directClaims.has('LEGAL_CASE_CLAIM')) &&
    (hasFinancialExtraction || hasRemoteControlRequest)
  ) {
    riskLevel = 'CRITICAL';
    intervention = 'END_AND_VERIFY';
    reasonCodes.push('RULE_CRIT_UNVERIFIED_AUTHORITY_EXTRACTION');
  }
  // Rule C4: Emergency / Relative / Scholarship / Task claim + urgent/conditional financial extraction + urgency/financial_condition
  else if (
    hasSensitiveClaim &&
    hasFinancialExtraction &&
    (directTactics.has('URGENCY') ||
      directTactics.has('FINANCIAL_CONDITION') ||
      directTactics.has('UNVERIFIED_BENEFIT') ||
      directClaims.has('WITHDRAWAL_ISSUE_CLAIM')) &&
    !callerEncouragesIndependentVerify
  ) {
    riskLevel = 'CRITICAL';
    intervention = directClaims.has('MEDICAL_EVENT_CLAIM') ? 'PAUSE_AND_VERIFY' : 'END_AND_VERIFY';
    reasonCodes.push('RULE_CRIT_URGENT_UNVERIFIED_FINANCIAL_EXTRACTION');
  }
  // Rule W1: Pre-payment early warning — Strong coercion + isolation/threat on unverified sensitive claim BEFORE money is requested
  else if (
    warnHasSensitiveClaim &&
    warnHasCoercion &&
    (warnTactics.size >= 2 ||
      (warnClaims.has('AUTHORITY_CLAIM') && warnClaims.has('LEGAL_CASE_CLAIM')))
  ) {
    riskLevel = 'WARNING';
    intervention = 'PAUSE_AND_VERIFY';
    reasonCodes.push('RULE_WARN_COERCIVE_ISOLATION_PROGRESSION');
  }
  // Rule W2: Suspicious sensitive action (install app, share screen, open unverified link, personal data, or transfer/OTP under AMBIGUOUS/fallback) with tactic or unverified claim
  else if (
    (warnHasHighRiskAction ||
      warnActions.has('OPEN_LINK') ||
      warnActions.has('DISCLOSE_PERSONAL_DATA')) &&
    (warnHasAnyTactic || warnHasSensitiveClaim || warnActions.has('DISCLOSE_SECRET')) &&
    !callerEncouragesIndependentVerify
  ) {
    riskLevel = 'WARNING';
    intervention = 'PAUSE_AND_VERIFY';
    reasonCodes.push('RULE_WARN_SENSITIVE_ACTION_UNVERIFIED_CONTEXT');
  }
  // Rule W3: Task withdrawal barrier or unverified benefit + financial condition
  else if (
    warnClaims.has('WITHDRAWAL_ISSUE_CLAIM') &&
    warnTactics.has('FINANCIAL_CONDITION')
  ) {
    riskLevel = 'WARNING';
    intervention = 'PAUSE_AND_VERIFY';
    reasonCodes.push('RULE_WARN_WITHDRAWAL_BARRIER_CONDITION');
  }
  // Rule CAU1: Unverified sensitive claim + single mild pressure/urgency/ambiguous signal
  else if (
    (warnHasSensitiveClaim && warnHasAnyTactic) ||
    (activeSupportedOrAmbiguousRemote.length >= 2 && warnHasSensitiveClaim && !callerEncouragesIndependentVerify)
  ) {
    riskLevel = 'CAUTION';
    intervention = 'REMIND';
    reasonCodes.push('RULE_CAUTION_UNVERIFIED_CLAIM_WITH_SIGNAL');
  } else {
    riskLevel = 'INFO';
    intervention = 'NONE';
    reasonCodes.push('RULE_INFO_NO_ACTIONABLE_MANIPULATION_COMBINATION');
  }

  if (userReportedPriorHarm && (riskLevel === 'WARNING' || riskLevel === 'CRITICAL')) {
    intervention = 'RECOVERY_GUIDANCE';
    reasonCodes.push('RULE_USER_REPORTED_PRIOR_HARM');
  }

  const scenarios = inferScenariosFromFindings(findings);
  const observedStage = deriveObservedStage(findings);
  const playbookId = selectPlaybookId(scenarios, userReportedPriorHarm);
  const playbook = kb.playbooks.get(playbookId) ?? kb.playbooks.get('PB_GENERIC')!;
  const relevantFacts = selectRelevantKnowledgeFacts(kb, scenarios);

  // Collect deduplicated evidence references from active findings contributing to context/decision
  const contributing = activeSupportedOrAmbiguousRemote.length > 0
    ? activeSupportedOrAmbiguousRemote
    : findings.filter((f) => f.status === 'ACTIVE');
  const seenRefKeys = new Set<string>();
  const evidenceRefs: ValidatedEvidenceRef[] = [];
  for (const f of contributing) {
    for (const ref of f.evidence) {
      const k = `${ref.spanId}:${ref.quote}`;
      if (!seenRefKeys.has(k)) {
        seenRefKeys.add(k);
        evidenceRefs.push(ref);
      }
    }
  }

  const uncertainties = [...modelUncertainties];
  uncertainties.push('Danh tính thực tế của người gọi chưa được xác minh kỹ thuật.');
  if (scenarios.includes('SC02')) {
    uncertainties.push(
      'Không loại trừ khả năng có tình huống y tế thật; không trì hoãn cấp cứu trong khi xác minh độc lập.'
    );
  }
  if (analysisStatus !== 'OK') {
    uncertainties.push(`Trạng thái bảo vệ bị suy giảm (${analysisStatus}); không chứng nhận cuộc gọi an toàn.`);
  }

  const lookupLabelVi = (f: (typeof findings)[number]): string | undefined => {
    const registry =
      f.kind === 'CLAIM' ? kb.claims : f.kind === 'TACTIC' ? kb.tactics : kb.actions;
    return registry.find((item) => item.id === f.taxonomyId)?.labelVi;
  };
  const prioritized = activeDirectRemote.length > 0 ? activeDirectRemote : contributing;
  const signalLabels: string[] = [];
  for (const f of prioritized) {
    const label = lookupLabelVi(f);
    if (!label) continue;
    const lowered = label.charAt(0).toLowerCase() + label.slice(1);
    if (!signalLabels.includes(lowered)) signalLabels.push(lowered);
    if (signalLabels.length >= 3) break;
  }
  const sampleQuote = evidenceRefs.at(-1)?.quote?.trim();
  const shortQuote =
    sampleQuote && sampleQuote.length > 64 ? `${sampleQuote.slice(0, 61)}…` : sampleQuote;

  const reasonVi =
    riskLevel === 'INFO'
      ? 'Chưa ghi nhận tổ hợp thao túng hoặc yêu cầu nhạy cảm cần cảnh báo.'
      : signalLabels.length > 0
        ? `${playbook.headlineVi}: phát hiện ${signalLabels.join(', ')}${shortQuote ? ` (ví dụ: "${shortQuote}")` : ''}.`
        : `${playbook.headlineVi}: phát hiện dấu hiệu rủi ro từ nội dung hội thoại.`;

  return {
    decisionId: `dec_${callId}_v${stateVersion}`,
    callId,
    stateVersion,
    consentEpoch,
    riskLevel,
    analysisStatus,
    intervention,
    scenarioLabels: scenarios,
    observedStage,
    activeFindingIds: activeDirectRemote.map((f) => f.findingId),
    evidenceRefs,
    reasonCodes,
    reasonVi,
    uncertainty: uncertainties,
    recommendedActionVi: playbook.adviceVi,
    playbookId: playbook.id,
    knowledgeFactIds: relevantFacts.map((f) => f.id),
    verificationRouteIds: playbook.routeIds,
    policyVersion: POLICY_VERSION,
    kbVersion: kb.kbVersion,
  };
}
