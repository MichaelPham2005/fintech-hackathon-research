import {
  ActionIdSchema,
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
// Transcript Redactor, Normalizer & Deterministic Evidence Validator
// Enforces GAC04: 100% mechanical quote/span resolution + zero fabricated refs
// ============================================================================

export function redactAndNormalizeVietnamese(rawText: string): {
  textRedacted: string;
  redactionCount: number;
} {
  const nfc = rawText.normalize('NFC').replace(/\s+/g, ' ').trim();
  let redactionCount = 0;

  // Mask 12-digit CCCD, 9-19 digit bank account numbers, and explicit 6-digit OTPs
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
  fabricatedEvidenceDetected: boolean;
  validatedFindings: ValidatedFinding[];
  parsedExtraction: ExtractionResult | null;
  errors: string[];
}

export function validateExtractionOutput(params: {
  rawJsonText: string;
  authorizedSpans: InferenceSpanInput[];
  callId: string;
  observedAtMs: number;
  stateVersion: number;
  consentEpoch: number;
  sourcePath: 'DETERMINISTIC' | 'FAST_LLM' | 'DEEP_LLM';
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
    // Strip markdown code fences only if a model wrapped valid JSON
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
      fabricatedEvidenceDetected: false,
      validatedFindings: [],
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
      fabricatedEvidenceDetected: false,
      validatedFindings: [],
      parsedExtraction: null,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const extraction = parsed.data;
  const validatedFindings: ValidatedFinding[] = [];
  let rejectedFindingCount = 0;
  let invalidSpanRefCount = 0;
  let quoteMismatchCount = 0;
  let invalidTaxonomyCount = 0;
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

      validRefs.push({
        sourceCallId: callId,
        spanId: sourceSpan.spanId,
        revision: sourceSpan.revision,
        quote: ev.quote.trim(),
        startMs: sourceSpan.startMs,
        endMs: sourceSpan.endMs,
        speaker: sourceSpan.speaker,
        provenance:
          sourceSpan.speaker === 'PROTECTED_USER' && cand.assertion === 'REPORTED'
            ? 'USER_REPORTED'
            : 'CURRENT_CALL',
      });
    }

    if (validRefs.length === 0) {
      rejectedFindingCount++;
      return;
    }

    // Apply deterministic lexical polarity sanity check:
    // If speaker explicitly says "không cung cấp OTP" / "đừng chuyển tiền" / "tuyệt đối không chia sẻ",
    // ensure assertion cannot be upgraded to DIRECT request on that exact span unless caller demands it elsewhere.
    let effectiveAssertion = cand.assertion;
    const allQuotesNegatedSafety = validRefs.every((r) => {
      const spanText = normalizeForQuoteCheck(spanMap.get(r.spanId)?.textRedacted ?? '');
      return (
        /(khong chia se|dung chia se|khong cung cap|tuyet doi khong|canh bao lua dao|khong chuyen tien cho nguoi la)/u.test(
          spanText.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
        )
      );
    });
    if (allQuotesNegatedSafety && cand.kind === 'ACTION' && effectiveAssertion === 'DIRECT') {
      effectiveAssertion = 'NEGATED';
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
    fabricatedEvidenceDetected: invalidSpanRefCount > 0 || quoteMismatchCount > 0,
    validatedFindings,
    parsedExtraction: extraction,
    errors,
  };
}
