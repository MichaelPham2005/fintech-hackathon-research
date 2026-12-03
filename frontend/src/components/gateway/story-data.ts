import { vi } from '@/i18n/vi';
// Public references checked 2 December 2026. Benchmarks are historical, 29 Nov.
export const references = vi.landing.references;

export const pipeline = vi.landing.pipeline;

export const labGroups = vi.landing.labGroups;

export const nodeFlowData = {
  title: 'Kiến trúc xử lý theo thời gian thực',
  subtitle: 'Từ luồng âm thanh tách kênh đến cảnh báo có trích dẫn nguyên văn',
  inputs: [
    { label: 'AUDIO TRỰC TIẾP', packet: 'AUDIO 40ms', y: 20 },
    { label: 'CALLER ID', packet: 'TRUST SCORE', y: 70 },
    { label: 'PHIÊN ÂM TRỰC TIẾP', packet: 'STT v2', y: 120 },
    { label: 'TỪ KHÓA RỦI RO', packet: 'LEXICAL', y: 170 },
    { label: 'TÍN HIỆU GIỌNG NÓI', packet: 'PROSODY', y: 220 },
    { label: 'NGỮ CẢNH CUỘC GỌI', packet: 'CONTEXT', y: 270 },
  ],
  hubDiamonds: [
    { label: 'STT v2', pos: 'top' },
    { label: 'GEMINI', pos: 'left' },
    { label: 'GUARD', pos: 'right' },
    { label: 'POLICY', pos: 'bottom' },
  ],
  outputs: [
    { label: 'CẢNH BÁO KHẨN CẤP', packet: 'CRITICAL', y: 30 },
    { label: 'ĐIỂM RỦI RO', packet: 'RISK 0–1', y: 90 },
    { label: 'TRÍCH DẪN NGUYÊN VĂN', packet: 'QUOTE 100%', y: 150 },
    { label: 'HÀNH ĐỘNG POLICY', packet: 'PLAYBOOK', y: 210 },
    { label: 'NHẬT KÝ KIỂM TOÁN', packet: 'AUDIT LOG', y: 270 },
  ],
} as const;

export const marketVisualData = {
  callBadge: 'CUỘC GỌI ĐẾN · ĐANG PHÂN TÍCH',
  callerName: 'Số lạ · Tự xưng Cán bộ điều tra',
  callQuote:
    '“Tài khoản của anh liên quan rửa tiền, phải chuyển ngay vào tài khoản tạm giữ và tuyệt đối không nói với ai.”',
  callAlert: 'CẢNH BÁO · SỨC ÉP + CHUYỂN TIỀN',
  callCaption:
    'Mô phỏng kịch bản lừa đảo trực tiếp trên CallShield VN (/self-test/police-impersonation)',
  statCards: [
    {
      value: 8000,
      decimals: 0,
      prefix: '',
      suffix: '+ tỷ đồng',
      locales: 'vi-VN' as string | undefined,
      highlight: true,
      label:
        'Thiệt hại do lừa đảo trực tuyến tại Việt Nam năm 2025 (Nguồn: Bộ Công an / VnEconomy)',
      source: '',
    },
    {
      value: 84.2,
      decimals: 1,
      prefix: '',
      suffix: '%',
      highlight: false,
      label: 'critical recall (16/19) khi chỉ dùng luật từ khóa cứng',
      source: 'Nguồn: Benchmark CallShield (60 hội thoại mẫu)',
    },
    {
      value: 5.71,
      decimals: 2,
      prefix: '',
      suffix: '%',
      highlight: false,
      label: 'báo động giả (2/35) trên lời nhắc OTP hoặc kể lại',
      source: 'Nguồn: Benchmark CallShield (rules-only baseline)',
    },
    {
      value: 1.58,
      decimals: 2,
      prefix: '',
      suffix: ' s',
      highlight: true,
      label: 'độ trễ trung vị từ âm thanh đến cảnh báo (mục tiêu < 3.0 s)',
      source: 'Nguồn: Đo thực tế 6 luồng live E2E (T0 → T3)',
    },
  ],
  bothSidesHeader: 'BẢO VỆ CẢ HAI PHÍA CUỘC GỌI',
  bothSidesNote: 'Số liệu benchmark nội bộ & phạm vi thiết kế',
  leftSideTitle: 'NGƯỜI NGHE CUỘC GỌI',
  leftSideStats: [
    { num: '1.58 s', desc: 'nhận cảnh báo kịp lúc trước khi mở ví' },
    { num: '100%', desc: 'trích dẫn nguyên văn để tự kiểm chứng' },
  ],
  rightSideTitle: 'TỔ CHỨC HỢP PHÁP',
  rightSideStats: [
    { num: '0/2', desc: 'báo động giả trên luồng test an toàn live' },
    { num: '6.22%', desc: 'WER tiếng Việt khi tách kênh người nói' },
  ],
} as const;

export const principlesData = {
  eyebrow: 'NGUYÊN LÝ THIẾT KẾ',
  heading: 'Tự do hiểu ngữ cảnh. Kỷ luật ở mọi quyết định.',
  cards: [
    {
      index: '01',
      title: 'Hiểu ngữ cảnh, không bắt chữ',
      body: 'Phân biệt tức thì giữa yêu cầu đọc OTP, lời nhắc bảo mật và câu chuyện kể lại.',
      kind: 'timeline' as const,
      steps: ['Cuộc gọi', 'Nhắc OTP', 'Phủ định', 'An toàn'],
      transcriptPre: 'Ngân hàng nhắc bạn ',
      transcriptMark: 'tuyệt đối không đưa mã OTP',
      transcriptPost: ' cho bất kỳ ai kể cả nhân viên ngân hàng.',
      badgeSafe: 'AN TOÀN · KHÔNG CẢNH BÁO NHẦM',
      footLeft: 'tuyệt đối không đưa',
      footRight: 'NO ALERT',
    },
    {
      index: '02',
      title: 'Vạch ranh giới cứng cho AI',
      body: 'LLM chỉ trích xuất tín hiệu có trích dẫn. Quy tắc xác định giữ quyền phát cảnh báo.',
      kind: 'split' as const,
      leftPills: ['Ẩn số OTP / TK', 'Trích xuất ý định', 'Khớp nguyên văn'],
      rightPills: ['CRITICAL', 'Cần kiểm chứng', 'Degraded an toàn'],
    },
    {
      index: '03',
      title: 'Chứng minh bằng đo lường',
      body: 'Tối ưu schema từ 1,760 xuống 305 tokens để giữ tổng độ trễ dưới ngưỡng 2 giây.',
      kind: 'sparkline' as const,
      metricNum: 6,
      metricSuffix: '/6',
      metricLabel: 'độ chính xác E2E trên âm thanh live',
    },
  ],
} as const;

export const latencyData = {
  heading: 'Từ tiếng nói đến cảnh báo',
  total: {
    label: 'Tổng độ trễ',
    value: '1,58 s',
    note: 'Nhanh hơn 2× ngưỡng mục tiêu 3,0 s',
  },
  phases: [
    {
      name: 'Nhận diện giọng nói (STT)',
      duration: '~0,14 s',
      desc: 'Chuyển âm thanh tiếng Việt thành văn bản tức thì',
      pct: 9,
      delay: 0,
    },
    {
      name: 'Phân tích ngữ cảnh (AI)',
      duration: '~1,25 s',
      desc: 'Phát hiện kịch bản đe dọa, giả danh, ép chuyển tiền',
      pct: 79,
      delay: 0.15,
    },
    {
      name: 'Kiểm tra & Cảnh báo (Policy)',
      duration: '~0,19 s',
      desc: 'Xác thực trích dẫn và bật cảnh báo trên màn hình',
      pct: 12,
      delay: 0.3,
    },
  ],
} as const;
