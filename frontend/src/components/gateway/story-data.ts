import { vi } from '@/i18n/vi';

// Verified public references checked 2–3 December 2026.
// Numbers are strictly isolated by domain (Market vs. Engineering vs. Business)
// and formatted in Vietnamese locale (comma decimals, dot thousands).
export const references = vi.landing.references;
export const pipeline = vi.landing.pipeline;
export const labGroups = vi.landing.labGroups;

export const realCaseData = {
  badge: 'Vụ việc thực tế · Đồng Nai (11/2026)',
  headline: 'Cuộc gọi mạo danh Công an xã. Mất trắng 350 triệu đồng.',
  sourceNote:
    'Nguồn: Báo Đại Đoàn Kết (25/11/2026), Bảo vệ Pháp luật (26/11/2026), Đồng Nai (02/12/2026).',
  steps: [
    {
      step: '01',
      phase: 'Cuộc gọi bất ngờ',
      detail: 'Tự xưng Công an xã, giục cập nhật VNeID cho con dưới 6 tuổi.',
      state: 'normal' as const,
    },
    {
      step: '02',
      phase: 'Gửi link & đòi mã xác thực',
      detail: 'Dẫn dắt bấm link lạ và yêu cầu đọc mã xác thực ngay trên máy.',
      state: 'intervention' as const,
      callout: 'CallShield cảnh báo & mở kênh xác minh ngay tại đây',
    },
    {
      step: '03',
      phase: 'Áp lực không kịp kiểm chứng',
      detail: 'Tin danh nghĩa cơ quan chức năng, hai vợ chồng làm theo.',
      state: 'pressure' as const,
    },
    {
      step: '04',
      phase: 'Mất tiền thực tế',
      detail: 'Tài khoản bị rút sạch 350 triệu đồng (315tr + 35tr).',
      state: 'loss' as const,
    },
  ],
} as const;

export const marketMetrics = [
  {
    id: 'loss',
    figure: '>8.000 tỷ ₫',
    label: 'Thiệt hại lừa đảo trực tuyến VN 2025',
    scope:
      'Ước tính đa kênh trực tuyến — không phải thiệt hại riêng kênh thoại hay TAM.',
    sourceLabel: 'Bộ Công an / NCA 2025',
    refId: 'R1' as const,
    tone: 'alert' as const,
    barPct: null,
  },
  {
    id: 'nca',
    figure: '62,08%',
    label: 'Từng gặp cuộc gọi giả danh cơ quan',
    scope:
      'Khảo sát trực tuyến ~60.000 người — mức độ tiếp xúc, không phải tỷ lệ mất tiền.',
    sourceLabel: 'Khảo sát NCA 2024',
    refId: 'R3' as const,
    tone: 'teal' as const,
    barPct: 62.08,
  },
  {
    id: 'gsma',
    figure: '52%',
    label: 'Tỷ trọng kênh thoại trong tiếp cận lừa đảo',
    scope:
      'Tỷ lệ chọn kênh thoại trong hỗn hợp nhiều kênh tiếp cận tại Việt Nam (n=517).',
    sourceLabel: 'GSMA ASEAN 2025',
    refId: 'R4' as const,
    tone: 'navy' as const,
    barPct: 52,
  },
] as const;

export const scamVectors = [
  {
    title: 'Giả danh cơ quan',
    body: 'Dọa pháp lý hoặc cập nhật VNeID để ép chuyển tiền.',
    refId: 'R2' as const,
  },
  {
    title: 'Người thân cấp cứu',
    body: 'Tạo tin tai nạn giả, giục chuyển viện phí gấp.',
    refId: 'R2' as const,
  },
  {
    title: 'Học bổng & phí gấp',
    body: 'Ép đóng phí giữ suất trước hạn chót giả.',
    refId: 'R2' as const,
  },
  {
    title: 'Chiếm đoạt mã OTP',
    body: 'Mượn cớ xác minh tài khoản để lấy OTP.',
    refId: 'R5' as const,
  },
] as const;

export const defenseStages = [
  {
    stage: '01 · Trước cuộc gọi',
    title: 'Caller-ID & Chặn số rác',
    players: 'nTrust · Viettel Vcall ID · MobiFone Anti Spam · Truecaller',
    strength: 'Cảnh báo nhanh số điện thoại đã bị cộng đồng báo cáo.',
    gap: 'Không đọc được nội dung hội thoại khi kẻ gian đổi số mới.',
    highlight: false,
  },
  {
    stage: '02 · TRONG CUỘC GỌI',
    title: 'CallShield VN — Hiểu ngữ cảnh Việt',
    players: 'Pixel Scam Detection chưa hỗ trợ VN (kiểm tra 02/12/2026)',
    strength:
      'Phân tích ý định tiếng Việt, trích dẫn nguyên văn và mở kênh tự xác minh ngay lúc bị gây áp lực.',
    gap: 'Chỉ phân tích cuộc gọi được hỗ trợ, có đồng thuận. Không đọc Zalo, SMS hoặc ứng dụng ngân hàng khi người gọi yêu cầu chuyển sang đó.',
    highlight: true,
  },
  {
    stage: '03 · Lúc giao dịch',
    title: 'Cảnh báo tài khoản & Sinh trắc học',
    players: 'MoMo · Hệ thống cảnh báo tài khoản ngân hàng (SIMO) · QĐ 2345',
    strength:
      'Cảnh báo tài khoản nhận nghi ngờ lừa đảo và xác thực sinh trắc học lúc chuyển tiền.',
    gap: 'Khó chặn tài khoản rác mới mở chưa bị báo cáo, hoặc khi nạn nhân tự làm theo vì bị thao túng.',
    highlight: false,
  },
] as const;

export const pipelineNodeMeta = [
  {
    zone: 'intake' as const,
    shortTag: 'STT v2',
    zoneLabel: 'Đầu vào có đồng thuận',
  },
  {
    zone: 'intake' as const,
    shortTag: 'Redaction',
    zoneLabel: 'Đầu vào có đồng thuận',
  },
  {
    zone: 'core' as const,
    shortTag: 'Gemini v2.1',
    zoneLabel: 'Luồng nhanh · LangGraph (< 2.000 ms)',
  },
  {
    zone: 'core' as const,
    shortTag: 'Policy Gate',
    zoneLabel: 'Luồng nhanh · LangGraph (< 2.000 ms)',
  },
  {
    zone: 'async' as const,
    shortTag: '9 kênh duyệt',
    zoneLabel: 'Luồng bất đồng bộ (< 1.500 ms)',
  },
] as const;

export const latencyChartData = [
  {
    stage: 'STT v2',
    fullName: 'Chốt lời thoại STT (p50 riêng)',
    seconds: 0.14,
    fill: '#005f68',
  },
  {
    stage: 'Gemini AI',
    fullName: 'Phân tích ngữ cảnh (warm)',
    seconds: 1.25,
    fill: '#007f89',
  },
  {
    stage: 'Policy & WS',
    fullName: 'Validate + Policy + Đẩy WS',
    seconds: 0.19,
    fill: '#405e73',
  },
  {
    stage: 'Trung vị E2E',
    fullName: 'Đo thực tế T0 → T3 (n=6 live)',
    seconds: 1.58,
    fill: '#062333',
  },
] as const;

export const costChartData = [
  {
    name: 'Google Streaming STT (2 luồng)',
    value: 83.8,
    usd: 0.032,
    fill: '#062333',
  },
  {
    name: 'Gemini Flash-Lite (kịch bản tổng hợp)',
    value: 16.2,
    usd: 0.00618,
    fill: '#007f89',
  },
] as const;

export const businessEcosystem = {
  title: 'Ai hưởng lợi, ai trả phí và bài toán chi phí?',
  disclaimer:
    'Giả thuyết thương mại cần kiểm chứng qua pilot — chưa có đối tác ký kết.',
  roles: [
    {
      role: 'Người được bảo vệ',
      who: 'Phụ huynh · Người dùng ví',
      value: 'Nhận cảnh báo có trích dẫn và kênh xác minh chính thức.',
      badge: 'Beneficiary',
    },
    {
      role: 'Nền tảng cấp luồng thoại',
      who: 'App gọi opt-in · Tổng đài CSKH',
      value: 'Cung cấp luồng âm thanh hợp lệ có đồng thuận & phân phối.',
      badge: 'Audio Host',
    },
    {
      role: 'Khách hàng trả phí',
      who: 'Ví điện tử · Ngân hàng · B2B2C',
      value: 'Giả thuyết: giảm tranh chấp lừa đảo, tăng niềm tin giao dịch.',
      badge: 'Proposed Buyer',
    },
  ],
  revenueModels: [
    {
      title: 'B2B2C Platform License (Chính)',
      pricing: 'Theo người dùng bảo vệ hoặc gói hạn mức phút',
      note: 'Tích hợp SDK / phòng gọi opt-in; đối tác tự quyết định hành động thanh toán.',
      primary: true,
    },
    {
      title: 'Gói gia đình có hạn mức (Thứ cấp)',
      pricing: '19k–29k ₫/tháng (giới hạn ~15–20 phút/tháng)',
      note: 'Ở mức ~950–1.000 ₫/phút chi phí STT+LLM, cần hạn mức rõ để đảm bảo biên — không bán gói không giới hạn.',
      primary: false,
    },
  ],
} as const;

export const roadmapMilestones = [
  {
    phase: 'Giai đoạn 1',
    time: 'Hiện tại · 12/2026',
    status: 'done' as const,
    statusLabel: 'Đã hoàn thiện',
    title: 'MVP & Self-Test chạy thật',
    items: [
      '8 tình huống Self-Test + micro trực tiếp',
      'Dual-LangGraph Protection & Investigation',
      '9 thẻ kiến thức & 9 kênh xác minh đã duyệt',
    ],
    gate: 'Đã sẵn sàng để giám khảo trải nghiệm trực tiếp.',
  },
  {
    phase: 'Giai đoạn 2',
    time: 'Q1 2027',
    status: 'next' as const,
    statusLabel: 'Kế tiếp',
    title: 'Controlled Pilot có đồng thuận',
    items: [
      'Thử nghiệm người dùng trên kịch bản tổng hợp',
      'Nghiên cứu kiểm tra tin nhắn do người dùng chủ động chia sẻ',
      'Đo độ hiểu cảnh báo & tỷ lệ tự xác minh',
      'Đo phân bố độ trễ p95 & báo động giả thực tế',
    ],
    gate: 'Cổng chuyển tiếp: đạt ngưỡng dễ hiểu & ổn định p95.',
  },
  {
    phase: 'Giai đoạn 3',
    time: 'Q2–Q3 2027',
    status: 'planned' as const,
    statusLabel: 'Dự kiến',
    title: 'Thí điểm đối tác B2B2C',
    items: [
      'Hoàn thiện gọi 2 thiết bị; nghiên cứu sự kiện rủi ro có thời hạn và đồng thuận',
      'Thí điểm với nền tảng có quyền thoại hợp lệ',
      'Kiểm chứng mức sẵn sàng trả phí (WTP)',
    ],
    gate: 'Cổng chuyển tiếp: xác nhận tích hợp & unit economics.',
  },
  {
    phase: 'Giai đoạn 4',
    time: 'Q4 2027+',
    status: 'planned' as const,
    statusLabel: 'Mở rộng',
    title: 'Mở rộng hệ sinh thái FinTech',
    items: [
      'Đề xuất điểm dừng xác minh trước giao dịch; phụ thuộc quyền tích hợp của đối tác',
      'Tối ưu chi phí STT/LLM theo lưu lượng thực',
      'Mở rộng kho kịch bản & kênh xác minh tự động',
    ],
    gate: 'Phụ thuộc kết quả pilot & thỏa thuận đối tác.',
  },
] as const;

export const judgeRecommendedMap: Record<string, string> = {
  'police-impersonation': '1 · Thử áp lực',
  'otp-negation': '2 · Thử ngữ cảnh',
  'ai-degraded': '3 · Thử suy giảm',
};

export const scenarioCategoryMap: Record<string, string> = {
  'family-emergency': 'Kịch bản cấp cứu',
  'scholarship-fee': 'Kịch bản học phí',
  'reported-scam': 'Lời kể quá khứ',
  'speaker-correction': 'Đính chính ngữ cảnh',
  'insufficient-evidence': 'Dấu hiệu chưa đủ',
};
