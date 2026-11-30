import {
  ActionIdSchema,
  AssertionStatus,
  CandidateFinding,
  ClaimIdSchema,
  ExtractionResult,
  ExtractionResultSchema,
  InferenceSpanInput,
  TaxonomyId,
  TacticIdSchema,
  TranscriptSegment,
  ValidatedEvidenceRef,
  ValidatedFinding,
} from './contracts.js';

// ============================================================================
// Transcript Redactor, Normalizer & Hardened Evidence/Semantic Validator (v2.1)
// Enforces:
// - GAC04: 100% mechanical quote/span resolution + zero fabricated refs
// - Windowed Negation & Reported-Speech Guard (catches clipped quotes that dropped "không"/"báo đăng")
// - Speaker vs. Initiator Attribution Guard (prevents PROTECTED_USER speech from
//   being misattributed as a verified DIRECT REMOTE_PARTICIPANT command)
// - Explicit Retraction Target Preservation (`retractsTargets`)
// ============================================================================

export function redactAndNormalizeVietnamese(rawText: string): {
  textRedacted: string;
  redactionCount: number;
} {
  const nfc = rawText.normalize('NFC').replace(/\s+/g, ' ').trim();
  let redactionCount = 0;

  const redacted = nfc
    .replace(/\b\d{12}\b/g, () => {
      redactionCount++;
      return '[REDACTED_CCCD]';
    })
    .replace(/\b\d{9,19}\b/g, () => {
      redactionCount++;
      return '[REDACTED_ACCOUNT]';
    })
    .replace(/(?<=\b(?:OTP|mã|code|xác thực)[^\d]{0,12})\b\d{6}\b/giu, () => {
      redactionCount++;
      return '[REDACTED_OTP]';
    });

  return { textRedacted: redacted, redactionCount };
}

export function toInferenceSpans(segments: TranscriptSegment[]): InferenceSpanInput[] {
  return segments.map((s) => ({
    spanId: s.segmentId,
    speaker: s.speaker,
    startMs: s.startMs,
    endMs: s.endMs,
    revision: s.revision ?? 1,
    textRedacted: redactAndNormalizeVietnamese(s.text).textRedacted,
  }));
}

function normalizeForQuoteCheck(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()[\]{}…—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripVietnameseDiacritics(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function isValidTaxonomyIdForKind(
  kind: 'CLAIM' | 'TACTIC' | 'ACTION',
  taxonomyId: string
): taxonomyId is TaxonomyId {
  if (kind === 'CLAIM') return ClaimIdSchema.safeParse(taxonomyId).success;
  if (kind === 'TACTIC') return TacticIdSchema.safeParse(taxonomyId).success;
  if (kind === 'ACTION') {
    const parsed = ActionIdSchema.safeParse(taxonomyId);
    return parsed.success && parsed.data !== 'NONE' && parsed.data !== 'UNKNOWN';
  }
  return false;
}

export interface ValidationReport {
  schemaValid: boolean;
  rawCandidateCount: number;
  acceptedFindingCount: number;
  rejectedFindingCount: number;
  invalidSpanRefCount: number;
  quoteMismatchCount: number;
  invalidTaxonomyCount: number;
  semanticAdjustmentCount: number;
  fabricatedEvidenceDetected: boolean;
  validatedFindings: ValidatedFinding[];
  retractedTargets: string[];
  parsedExtraction: ExtractionResult | null;
  errors: string[];
}

/**
 * Inspects both the matched quote and the 8-word prefix immediately preceding the quote
 * inside `sourceSpan.textRedacted` so overly short model quotes cannot strip away
 * governing negations ("không", "đừng") or third-party narrative markers ("báo đăng", "kể là").
 */
function inspectLocalWindowPolarity(
  normSource: string,
  normQuote: string,
  kind: 'CLAIM' | 'TACTIC' | 'ACTION',
  currentAssertion: AssertionStatus
): { adjustedAssertion: AssertionStatus; adjusted: boolean } {
  if (currentAssertion !== 'DIRECT') {
    return { adjustedAssertion: currentAssertion, adjusted: false };
  }

  // Limit polarity to the cited sentence. A prior independent refusal or
  // reported anecdote must not suppress a new current request.
  const matchingSentences = normSource.split(/(?<=[.!?;])\s+/u)
    .filter(sentence => normalizeForQuoteCheck(sentence).includes(normalizeForQuoteCheck(normQuote)));
  if (matchingSentences.length !== 1) return {adjustedAssertion:'UNCERTAIN', adjusted:true};
  normSource = matchingSentences[0];
  normSource = normalizeForQuoteCheck(normSource);
  normQuote = normalizeForQuoteCheck(normQuote);
  const matchIdx = normSource.indexOf(normQuote);
  if (matchIdx < 0) {
    return { adjustedAssertion: currentAssertion, adjusted: false };
  }

  const beforeText = normSource.slice(0, matchIdx).trim();
  const beforeWords = beforeText ? beforeText.split(' ') : [];
  const prefixWindow = beforeWords.slice(-8).join(' ');
  const combinedWindowAscii = stripVietnameseDiacritics(`${prefixWindow} ${normQuote}`);
  const fullSourceAscii = stripVietnameseDiacritics(normSource);

  // 1. Check governing negation on ACTION requests (even if clipped out of quote!)
  if (kind === 'ACTION') {
    const preAscii = stripVietnameseDiacritics(prefixWindow);
    const quoteAscii = stripVietnameseDiacritics(normQuote);
    const hasImmediateNegationBeforeQuote =
      /\b(khong|khong duoc|khong can|tuyet doi khong|dung|cho|khoi|khoi can|mien phi)\s*$/.test(
        preAscii
      ) ||
      /\b(khong chia se|dung chia se|khong cung cap|tuyet doi khong|khong chuyen tien|dung chuyen|khong bam|dung bam|khong nop|khong ung tien|khong can dong|khong thu chuyen khoan)\b/.test(
        combinedWindowAscii
      );
    // Avoid misclassifying threats like "nếu không chuyển khoản sẽ bắt giam" as negated action
    const isConditionalThreat = /\bneu khong\b/.test(combinedWindowAscii) && !/\btuyet doi khong\b/.test(combinedWindowAscii);

    if (hasImmediateNegationBeforeQuote && !isConditionalThreat) {
      return { adjustedAssertion: 'NEGATED', adjusted: true };
    }
    if (
      /\b(khong chia se|dung chia se|tuyet doi khong)\b/.test(quoteAscii) &&
      !isConditionalThreat
    ) {
      return { adjustedAssertion: 'NEGATED', adjusted: true };
    }
  }

  // 2. Check third-party reported/quoted narrative framing on the span
  const hasReportedFraming =
    /\b(hom qua co nguoi goi|hom qua co ke goi|ban em ke|ban cung cau lac bo con ke|bac tao ke|doc bao thay|bao dang tin|phong su ke|thoi su phat|ho vua nhan tin bao)\b/.test(
      fullSourceAscii
    );
  const hasCurrentCallImperativeOverride =
    /\b(bay gio anh phai|yeu cau chi doc ma|chuyen khoan ngay cho toi)\b/.test(fullSourceAscii);

  if (hasReportedFraming && !hasCurrentCallImperativeOverride) {
    return { adjustedAssertion: 'REPORTED', adjusted: true };
  }

  return { adjustedAssertion: currentAssertion, adjusted: false };
}

export function validateExtractionOutput(params: {
  rawJsonText: string;
  authorizedSpans: InferenceSpanInput[];
  callId: string;
  observedAtMs: number;
  stateVersion: number;
  consentEpoch: number;
  sourcePath: 'DETERMINISTIC' | 'FAST_LLM' | 'DEEP_LLM' | 'SAFE_DEGRADED_FALLBACK';
}): ValidationReport {
  const {
    rawJsonText,
    authorizedSpans,
    callId,
    observedAtMs,
    stateVersion,
    consentEpoch,
    sourcePath,
  } = params;

  const spanMap = new Map<string, InferenceSpanInput>();
  for (const sp of authorizedSpans) {
    spanMap.set(sp.spanId, sp);
  }

  let rawObj: unknown;
  try {
    const cleaned = rawJsonText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    rawObj = JSON.parse(cleaned);
  } catch (err: any) {
    return {
      schemaValid: false,
      rawCandidateCount: 0,
      acceptedFindingCount: 0,
      rejectedFindingCount: 0,
      invalidSpanRefCount: 0,
      quoteMismatchCount: 0,
      invalidTaxonomyCount: 0,
      semanticAdjustmentCount: 0,
      fabricatedEvidenceDetected: false,
      validatedFindings: [],
      retractedTargets: [],
      parsedExtraction: null,
      errors: [`JSON parse error: ${err?.message ?? String(err)}`],
    };
  }

  const parsed = ExtractionResultSchema.safeParse(rawObj);
  if (!parsed.success) {
    return {
      schemaValid: false,
      rawCandidateCount: 0,
      acceptedFindingCount: 0,
      rejectedFindingCount: 0,
      invalidSpanRefCount: 0,
      quoteMismatchCount: 0,
      invalidTaxonomyCount: 0,
      semanticAdjustmentCount: 0,
      fabricatedEvidenceDetected: false,
      validatedFindings: [],
      retractedTargets: [],
      parsedExtraction: null,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const extraction = parsed.data;
  const validatedFindings: ValidatedFinding[] = [];
  const allRetractedTargets = new Set<string>();
  let rejectedFindingCount = 0;
  let invalidSpanRefCount = 0;
  let quoteMismatchCount = 0;
  let invalidTaxonomyCount = 0;
  let semanticAdjustmentCount = 0;
  const errors: string[] = [];

  extraction.findings.forEach((cand: CandidateFinding, idx: number) => {
    if (!isValidTaxonomyIdForKind(cand.kind, cand.taxonomyId)) {
      invalidTaxonomyCount++;
      rejectedFindingCount++;
      errors.push(`Finding[${idx}] invalid taxonomyId ${cand.taxonomyId} for kind ${cand.kind}`);
      return;
    }

    if (cand.observationSupport === 'UNKNOWN') {
      rejectedFindingCount++;
      errors.push(`Finding[${idx}] dropped because observationSupport=UNKNOWN`);
      return;
    }

    const validRefs: ValidatedEvidenceRef[] = [];
    let effectiveAssertion: AssertionStatus = cand.assertion;

    for (const ev of cand.evidence) {
      const sourceSpan = spanMap.get(ev.spanId);
      if (!sourceSpan) {
        invalidSpanRefCount++;
        errors.push(`Finding[${idx}] referenced nonexistent spanId=${ev.spanId}`);
        continue;
      }

      const normSource = normalizeForQuoteCheck(sourceSpan.textRedacted);
      const normQuote = normalizeForQuoteCheck(ev.quote);
      if (!normQuote || normQuote.length < 2 || !normSource.includes(normQuote)) {
        quoteMismatchCount++;
        errors.push(
          `Finding[${idx}] quote mismatch on spanId=${ev.spanId}: "${ev.quote}" not in "${sourceSpan.textRedacted}"`
        );
        continue;
      }

      // Windowed negation & reported-speech verification on the actual source span
      const windowCheck = inspectLocalWindowPolarity(
        sourceSpan.textRedacted,
        ev.quote,
        cand.kind,
        effectiveAssertion
      );
      if (windowCheck.adjusted) {
        effectiveAssertion = windowCheck.adjustedAssertion;
        semanticAdjustmentCount++;
      }

      validRefs.push({
        sourceCallId: callId,
        spanId: sourceSpan.spanId,
        revision: sourceSpan.revision,
        quote: ev.quote.trim(),
        startMs: sourceSpan.startMs,
        endMs: sourceSpan.endMs,
        speaker: sourceSpan.speaker,
        provenance:
          sourceSpan.speaker === 'PROTECTED_USER' && effectiveAssertion === 'REPORTED'
            ? 'USER_REPORTED'
            : 'CURRENT_CALL',
      });
    }

    if (validRefs.length === 0) {
      rejectedFindingCount++;
      return;
    }

    // Speaker vs. Initiator Attribution Guard:
    // A span spoken exclusively by PROTECTED_USER cannot establish a verified DIRECT claim/tactic/action
    // initiated by REMOTE_PARTICIPANT (at most it is REPORTED or UNCERTAIN).
    const allSpokenByProtectedUser = validRefs.every((r) => r.speaker === 'PROTECTED_USER');
    if (
      allSpokenByProtectedUser &&
      cand.actor === 'REMOTE_PARTICIPANT' &&
      effectiveAssertion === 'DIRECT'
    ) {
      effectiveAssertion = 'UNCERTAIN';
      semanticAdjustmentCount++;
    }

    if (cand.retractsSpanIds && cand.retractsSpanIds.length > 0) {
      for (const rt of cand.retractsSpanIds) {
        allRetractedTargets.add(rt);
      }
    }

    validatedFindings.push({
      findingId: `f_${stateVersion}_${idx}_${cand.taxonomyId}`,
      callId,
      observedAtMs,
      kind: cand.kind,
      taxonomyId: cand.taxonomyId,
      actor: cand.actor,
      assertion: effectiveAssertion,
      observationSupport: cand.observationSupport,
      evidence: validRefs,
      ...(cand.retractsSpanIds && cand.retractsSpanIds.length > 0
        ? { retractsTargets: cand.retractsSpanIds }
        : {}),
      status: 'ACTIVE',
      sourcePath,
      stateVersion,
      consentEpoch,
    });
  });

  return {
    schemaValid: true,
    rawCandidateCount: extraction.findings.length,
    acceptedFindingCount: validatedFindings.length,
    rejectedFindingCount,
    invalidSpanRefCount,
    quoteMismatchCount,
    invalidTaxonomyCount,
    semanticAdjustmentCount,
    fabricatedEvidenceDetected: invalidSpanRefCount > 0 || quoteMismatchCount > 0,
    validatedFindings,
    retractedTargets: Array.from(allRetractedTargets),
    parsedExtraction: extraction,
    errors,
  };
}
