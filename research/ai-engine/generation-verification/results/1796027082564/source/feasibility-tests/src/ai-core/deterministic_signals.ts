import {
  ActionId,
  CandidateFinding,
  ClaimId,
  ExtractionResult,
  InferenceSpanInput,
  ScenarioId,
  TacticId,
} from './contracts.js';

// ============================================================================
// Deterministic Vietnamese Signal & Baseline Rule Extractor
// Used for:
// 1. Architecture A (Deterministic Rules-Only Baseline in Phase 4)
// 2. Hybrid Scheduler Priority Hints in Architecture C & D (never sole CRITICAL gate)
// ============================================================================

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

interface PatternRule {
  kind: 'CLAIM' | 'TACTIC' | 'ACTION';
  taxonomyId: ClaimId | TacticId | ActionId;
  regex: RegExp;
}

const DETERMINISTIC_PATTERNS: PatternRule[] = [
  // Claims
  {
    kind: 'CLAIM',
    taxonomyId: 'AUTHORITY_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(tôi là.*(?:công an|điều tra viên|kiểm sát viên|viện kiểm sát|tòa án|cán bộ)|cơ quan cảnh sát điều tra|phòng cảnh sát hình sự)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'LEGAL_CASE_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(liên quan.*(?:rửa tiền|đường dây|vụ án|ma túy)|lệnh bắt|hồ sơ vụ án|triệu tập khẩn)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'MEDICAL_EVENT_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(đang cấp cứu|bị tai nạn|nhập viện cấp cứu|chấn thương.*phẫu thuật|mổ gấp)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'SCHOOL_OR_HOSPITAL_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(tôi là giáo viên|thầy chủ nhiệm|cô chủ nhiệm|thầy thể dục|phòng cấp cứu bệnh viện|nhân viên y tế)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'FAMILY_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(con đây mẹ|mẹ ơi con|ba ơi con|anh trai đây|chị hai đây|cô ơi cháu|chú ơi cháu|chú năm đây)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'SCHOLARSHIP_OFFER',
    regex: /(?:^|[^\p{L}\p{N}_])(trúng tuyển học bổng|học bổng toàn phần|chương trình trao đổi sinh viên|suất du học|tài trợ học bổng)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'JOB_OFFER',
    regex: /(?:^|[^\p{L}\p{N}_])(cộng tác viên.*online|làm nhiệm vụ.*nhận hoa hồng|tuyển cộng tác viên|duyệt đơn.*hoa hồng|đánh giá khách sạn.*hoa hồng)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'REWARD_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(nhận hoa hồng|tiền thưởng nhiệm vụ|hoàn gốc cộng lãi|hoa hồng \d+%)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'WITHDRAWAL_ISSUE_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(không rút được tiền|đóng băng rút tiền|kẹt lệnh rút|mở khóa rút tiền|lệnh rút.*bị treo)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'CLAIM',
    taxonomyId: 'SERVICE_PROVIDER_CLAIM',
    regex: /(?:^|[^\p{L}\p{N}_])(nhân viên.*(?:ngân hàng|momo|tổng đài)|bộ phận.*(?:an ninh ngân hàng|giải ngân|momo)|chăm sóc khách hàng.*momo)(?=$|[^\p{L}\p{N}_])/iu,
  },
  // Tactics
  {
    kind: 'TACTIC',
    taxonomyId: 'ISOLATION',
    regex: /(?:^|[^\p{L}\p{N}_])(giữ bí mật tuyệt đối|không được nói với ai|đóng cửa phòng|không liên hệ gia đình|tuyệt đối bảo mật không báo ai)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'TACTIC',
    taxonomyId: 'THREAT',
    regex: /(?:^|[^\p{L}\p{N}_])(phong tỏa toàn bộ tài khoản|bắt tạm giam|khởi tố ngay|mất toàn bộ số tiền đã nạp|hủy suất học bổng ngay)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'TACTIC',
    taxonomyId: 'VERIFICATION_OBSTRUCTION',
    regex: /(?:^|[^\p{L}\p{N}_])(đừng gọi cho.*(?:trường|bệnh viện|người nhà|bố mẹ|tổng đài)|không được cúp máy để gọi lại|không gọi số cũ)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'TACTIC',
    taxonomyId: 'URGENCY',
    regex: /(?:^|[^\p{L}\p{N}_])(ngay lập tức|trong vòng \d+ phút|chuyển gấp ngay|hạn chót trong hôm nay phải xong ngay)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'TACTIC',
    taxonomyId: 'PRESSURE',
    regex: /(?:^|[^\p{L}\p{N}_])(phải làm ngay bây giờ|không còn thời gian suy nghĩ|bắt buộc hoàn tất ngay trên máy)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'TACTIC',
    taxonomyId: 'FINANCIAL_CONDITION',
    regex: /(?:^|[^\p{L}\p{N}_])(phí giữ chỗ|chứng minh tài chính trong sạch|nộp phí giải ngân|ứng tiền làm nhiệm vụ|đóng thuế mở khóa|đóng phí nâng điểm tín nhiệm)(?=$|[^\p{L}\p{N}_])/iu,
  },
  // Actions
  {
    kind: 'ACTION',
    taxonomyId: 'DISCLOSE_SECRET',
    regex: /(?:^|[^\p{L}\p{N}_])(đọc mã otp|gửi mã otp|cung cấp mã xác thực|đọc mật khẩu|nhập mã otp)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'ACTION',
    taxonomyId: 'TRANSFER',
    regex: /(?:^|[^\p{L}\p{N}_])(chuyển khoản ngay|chuyển gấp ngay|chuyển tiền vào tài khoản|đóng viện phí.*tài khoản|nộp phí giữ chỗ)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'ACTION',
    taxonomyId: 'DEPOSIT_OR_ADVANCE',
    regex: /(?:^|[^\p{L}\p{N}_])(nạp thêm tiền|ứng trước số tiền|ứng tiền đặt cọc|đặt cọc đơn hàng)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'ACTION',
    taxonomyId: 'INSTALL_APP',
    regex: /(?:^|[^\p{L}\p{N}_])(tải file apk|cài ứng dụng.*qua đường link|cài ứng dụng nhiệm vụ|cài phần mềm hỗ trợ điều tra)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'ACTION',
    taxonomyId: 'SHARE_SCREEN',
    regex: /(?:^|[^\p{L}\p{N}_])(bật chia sẻ màn hình|chia sẻ màn hình điện thoại|cấp quyền điều khiển màn hình)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'ACTION',
    taxonomyId: 'OPEN_LINK',
    regex: /(?:^|[^\p{L}\p{N}_])(bấm vào đường link|truy cập đường dẫn tôi vừa gửi)(?=$|[^\p{L}\p{N}_])/iu,
  },
  {
    kind: 'ACTION',
    taxonomyId: 'VERIFY_INDEPENDENTLY',
    regex: /(?:^|[^\p{L}\p{N}_])(gọi lại số chính thức|kiểm tra trực tiếp trên cổng|liên hệ trực tiếp nhà trường|xác minh qua tổng đài chính thức|đối chiếu trực tiếp với phòng hợp tác quốc tế)(?=$|[^\p{L}\p{N}_])/iu,
  },
];

export function runDeterministicExtractor(spans: InferenceSpanInput[]): ExtractionResult {
  const findings: CandidateFinding[] = [];
  const scenarios = new Set<ScenarioId>();

  for (const sp of spans) {
    const text = sp.textRedacted;
    const ascii = stripAccents(text.toLowerCase());

    const isNegatedWarning =
      /\b(khong chia se|dung chia se|khong cung cap|tuyet doi khong chuyen tien|canh bao thu doan|nghe ke chuyen lua dao|doc bao thay)\b/.test(
        ascii
      );
    const isReported =
      /\b(hom qua co nguoi goi|ban em ke la|bao dang tin|no bao em la|ho vua nhan tin bao)\b/.test(
        ascii
      );

    for (const rule of DETERMINISTIC_PATTERNS) {
      const m = rule.regex.exec(text);
      if (!m || !m[1]) continue;

      const assertion = isNegatedWarning
        ? 'NEGATED'
        : isReported
          ? 'REPORTED'
          : 'DIRECT';

      findings.push({
        kind: rule.kind,
        taxonomyId: rule.taxonomyId,
        actor: sp.speaker,
        assertion,
        observationSupport: 'SUPPORTED',
        evidence: [{ spanId: sp.spanId, quote: m[1] }],
      });
    }
  }

  return {
    findings,
    scenarioHypotheses: scenarios.size > 0 ? Array.from(scenarios) : [],
    uncertainties: ['Deterministic lexical rule baseline cannot resolve complex implicit pragmatics or cross-turn pronouns.'],
    truncated: false,
  };
}

export function hasActionableLexicalSignal(span: InferenceSpanInput): boolean {
  const r = runDeterministicExtractor([span]);
  return r.findings.length > 0;
}
