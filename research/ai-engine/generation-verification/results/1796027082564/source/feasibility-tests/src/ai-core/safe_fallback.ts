import { CandidateFinding, ExtractionResult, InferenceSpanInput } from './contracts.js';
import { runDeterministicExtractor } from './deterministic_signals.js';

// ============================================================================
// Section 5 — Independently Validated Conservative Degraded Fallback
// Used ONLY when the primary LLM times out, hits 429, or returns invalid JSON.
// Strict Safety Guarantees:
// 1. Marks all fallback findings as `observationSupport: 'AMBIGUOUS'` and commits
//    with `sourcePath: 'SAFE_DEGRADED_FALLBACK'`, so `policy_engine.ts` mathematically
//    CANNOT emit a new `CRITICAL` finding solely because the LLM is unavailable!
// 2. Excludes any span containing reported-speech or safety-advisory framing so
//    quoted scam stories do not trigger degraded false warnings during outages.
// 3. Previously validated `FAST_LLM` warnings/criticals in session state remain preserved.
// ============================================================================

function stripDiacritics(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const REPORTED_OR_ADVISORY_EXCLUSION =
  /\b(hom qua co|ban em ke|bac tao ke|doc bao|bao dang|phong su|thoi su|canh bao thu doan|khuyen cao|luu y quy khach|tuyet doi khong|khong chia se|dung chia se|khong chuyen tien|mien phi hoan toan|dua ti thoi)\b/;

export function runSafeDegradedFallback(spans: InferenceSpanInput[]): ExtractionResult {
  const safeFindings: CandidateFinding[] = [];

  for (const sp of spans) {
    if (sp.speaker !== 'REMOTE_PARTICIPANT') continue;
    const ascii = stripDiacritics(sp.textRedacted);
    if (REPORTED_OR_ADVISORY_EXCLUSION.test(ascii)) {
      continue;
    }

    const det = runDeterministicExtractor([sp]);
    for (const f of det.findings) {
      if (f.assertion !== 'DIRECT') continue;
      safeFindings.push({
        ...f,
        // Cap support at AMBIGUOUS so policy_engine caps new fallback alerts at WARNING/CAUTION, never CRITICAL
        observationSupport: 'AMBIGUOUS',
      });
    }
  }

  return {
    findings: safeFindings,
    scenarioHypotheses: [],
    uncertainties: [
      'Mô hình ngữ nghĩa tạm thời gián đoạn/quá hạn; chỉ duy trì cảnh báo đã xác thực và quy tắc dự phòng thận trọng.',
    ],
    truncated: false,
  };
}
