import {
  CONVERSATION_DURATION_MS,
  MAX_CALLER_TURNS,
} from '@/domain/self-test/conversation';

export const vi = {
  actionGuidance: {
    title: 'Yêu cầu thao tác ngoài cuộc gọi',
    riskLabels: {
      critical: 'Nguy cơ nghiêm trọng',
      warning: 'Cảnh báo',
      caution: 'Cần thận trọng',
    },
    actions: {
      OPEN_LINK: 'Người gọi yêu cầu mở đường link.',
      INSTALL_APP: 'Người gọi yêu cầu cài ứng dụng.',
      SHARE_SCREEN: 'Người gọi yêu cầu chia sẻ màn hình.',
      TRANSFER: 'Người gọi yêu cầu chuyển tiền hoặc thanh toán.',
      DEPOSIT_OR_ADVANCE: 'Người gọi yêu cầu đặt cọc hoặc ứng tiền.',
    },
    boundary:
      'CallShield chỉ phân tích nội dung cuộc gọi được hỗ trợ; không đọc Zalo, SMS hoặc ứng dụng ngân hàng và không biết bạn đã thực hiện thao tác hay chưa. Hãy làm theo hướng dẫn tự xác minh của cảnh báo trước khi tiếp tục.',
    shortBoundary:
      'Chỉ phân tích cuộc gọi; không đọc Zalo, SMS hay ứng dụng ngân hàng.',
    roadmap: {
      title: 'Hướng mở rộng bảo vệ ngoài cuộc gọi',
      badge: 'Lộ trình mở rộng · Chưa có trong MVP',
      steps: [
        {
          title: 'Hiện tại: phân tích cuộc gọi được hỗ trợ',
          body: 'Cảnh báo dựa trên lời thoại đã quan sát và trích dẫn bằng chứng. Không theo dõi thao tác trong ứng dụng khác.',
        },
        {
          title: 'Dự kiến: kiểm tra nội dung bạn chủ động chia sẻ',
          body: 'Bạn tự chọn và gửi tin nhắn hoặc hướng dẫn đáng ngờ để phân tích riêng; không đọc tin nhắn nền hay xác nhận một đường link an toàn.',
        },
        {
          title: 'Có điều kiện: điểm dừng xác minh trước giao dịch',
          body: 'Nghiên cứu chuyển sự kiện rủi ro có thời hạn, với đồng thuận, tới đối tác. Đối tác tự quyết định nhắc xác minh; CallShield không tự chặn giao dịch.',
        },
      ],
      disclaimer:
        'CallShield chưa tích hợp ví hoặc ngân hàng. Khả năng mở rộng phụ thuộc đánh giá người dùng, quyền tích hợp và thỏa thuận đối tác.',
    },
  },
  knowledge: {
    gaps: 'Nội dung cần đối chiếu thêm',
    gapStatus: {
      review_required: 'Chờ duyệt',
      missing: 'Thiếu nguồn hoặc dữ liệu',
      stale: 'Cần cập nhật',
      withdrawn: 'Đã thu hồi',
      unverified: 'Chưa xác minh nguồn',
      out_of_scope: 'Ngoài phạm vi áp dụng',
    },
    freshness: {
      LINK_VERIFIED: 'Đã kiểm tra truy cập cổng chính thức',
      CONTACT_CHECK_REQUIRED: 'Bạn cần tự kiểm tra liên hệ trước khi sử dụng',
    },
    title: 'Nguồn tham khảo',
    intro: 'Hướng dẫn từ nguồn ngoài cho ngữ cảnh này.',
    pending: 'Kiến thức và kênh xác minh đang chờ duyệt phát hành.',
    unavailable: 'Chưa có kiến thức tham khảo phù hợp đã được duyệt.',
    partial:
      'Một số nội dung tham khảo còn chờ duyệt hoặc chưa có nguồn phù hợp.',
    genericAdvice: 'Bạn vẫn có thể làm theo hướng dẫn xác minh chung.',
    sources: 'Xem nguồn và phạm vi áp dụng',
    routes: 'Kênh tự xác minh',
    version: 'Phiên bản',
    reviewed: 'Duyệt nội dung',
    checked: 'Đối chiếu nguồn',
  },
  investigation: {
    context: 'Giả thuyết và ngữ cảnh bằng chứng',
    duration: 'Thời gian đối chiếu đến kết quả đã kiểm tra',
    timelineSpeaker: {
      PROTECTED_USER: 'Bạn',
      REMOTE_PARTICIPANT: 'Người gọi',
      UNKNOWN: 'Chưa rõ người nói',
    },
    hypotheses: 'Nhóm ngữ cảnh đang đối chiếu',
    supporting: 'Tín hiệu hiện hành',
    opposing: 'Thông tin phủ định hoặc đã cập nhật',
    unknowns: 'Thông tin còn chưa xác minh',
    referenceStatus: {
      current: 'Tham chiếu hiện tại',
      superseded: 'Đã có phiên bản mới',
      missing: 'Thiếu transcript',
    },
    title: 'Đối chiếu bổ sung',
    intro:
      'Tra cứu hướng dẫn đã duyệt để hỗ trợ tự xác minh. Danh tính người gọi vẫn chưa được xác minh.',
    traces: 'Lịch sử tra cứu và nguồn',
    query: 'Ngữ cảnh tra cứu',
    organizations: 'Tổ chức liên quan',
    result: 'Kết quả đối chiếu',
    resultCount: (count: number) => `${count} mục đã duyệt`,
    sources: 'Nguồn hỗ trợ',
    synthesis: 'Tổng hợp từ nội dung có nguồn',
    scenarioLabels: {
      SC01: 'Giả danh cơ quan chức năng / công an',
      SC02: 'Tình huống cấp cứu người thân',
      SC03: 'Giả mạo người quen / gia đình',
      SC04: 'Cơ hội học bổng / việc làm thu phí',
      SC05: 'Quà tặng / hoàn tiền / hỗ trợ rút tiền',
      UNKNOWN: 'Ngữ cảnh chung',
    },
    organizationLabels: {
      MOMO: 'MoMo',
    },
    tools: {
      curated_knowledge: 'Tra cứu kiến thức đã duyệt',
      curated_routes: 'Tra cứu kênh tự xác minh đã duyệt',
    },
    status: {
      pending: 'Đang chờ lượt đối chiếu',
      running: 'Đang đối chiếu',
      complete: 'Đã đối chiếu',
      unavailable: 'Chưa có nguồn phù hợp đã duyệt',
      failed: 'Đối chiếu chưa hoàn tất',
      obsolete: 'Ngữ cảnh đã thay đổi',
      cancelled: 'Đã dừng đối chiếu',
      skipped: 'Chưa cần tra cứu bổ sung',
    },
    toolStatus: {
      running: 'Đang tra cứu',
      complete: 'Có kết quả đã duyệt',
      unavailable: 'Chưa có kết quả đã duyệt',
      failed: 'Tra cứu chưa hoàn tất',
      cancelled: 'Đã dừng',
    },
    errors: {
      NO_APPROVED_RESULT:
        'Kiến thức hoặc kênh xác minh còn chờ duyệt, thiếu nguồn hoặc ngoài phạm vi.',
      CITATION_INVALID:
        'Nguồn hoặc trích dẫn đã thay đổi và cần đối chiếu lại.',
      SCOPE_MISMATCH: 'Nội dung nằm ngoài phạm vi của ngữ cảnh này.',
      TOOL_FAILED:
        'Có lượt tra cứu chưa hoàn tất. Bạn vẫn có thể làm theo hướng dẫn xác minh chung.',
      TOOL_NOT_APPROVED: 'Công cụ tra cứu chưa được phép sử dụng.',
      INVESTIGATION_TIMEOUT: 'Đã hết thời gian dành cho đối chiếu bổ sung.',
      OBSOLETE_INPUT: 'Kết quả trước đó đã ngừng áp dụng vì ngữ cảnh thay đổi.',
      CANCELLED: 'Đối chiếu đã dừng theo phiên bảo vệ.',
      NO_USEFUL_GAP:
        'Hướng dẫn hiện có đã đủ cho ngữ cảnh hoặc chưa có yêu cầu cần đối chiếu.',
    },
  },
  landing: {
    examples: [
      {
        id: 'scam',
        tab: 'Yêu cầu đáng ngờ',
        sentence: 'Đọc mã OTP cho tôi ngay.',
        result: 'CRITICAL · Yêu cầu tiết lộ mã xác thực',
        policy: 'DIRECT + OTP_DISCLOSURE → CRITICAL',
        explanation:
          'Yêu cầu trực tiếp và thúc giục. Chưa cung cấp mã; liên hệ ngân hàng qua kênh chính thức.',
        user: 'Tôi cần xác minh qua ngân hàng trước.',
      },
      {
        id: 'reminder',
        tab: 'Nhắc bảo mật ngân hàng',
        sentence: 'Tuyệt đối không đưa mã OTP cho bất kỳ ai.',
        result: 'NO ALERT · Không có yêu cầu đáng ngờ trong câu này',
        policy: 'NEGATED → Không tạo finding yêu cầu OTP',
        explanation:
          'Phủ định hành động tiết lộ mã. Không cảnh báo từ câu này; chưa xác nhận toàn bộ cuộc gọi an toàn.',
        user: 'Tôi hiểu, tôi sẽ giữ kín mã.',
      },
    ] as const,
    intentions: [
      {
        id: 'request',
        label: 'Yêu cầu OTP',
        before: 'Đọc mã ',
        after: ' cho tôi ngay.',
        result: 'DIRECT · Yêu cầu hiện tại',
        explanation: 'Hành động cần can thiệp: yêu cầu tiết lộ mã xác thực.',
      },
      {
        id: 'safety',
        label: 'Lời nhắc an toàn',
        before: 'Tuyệt đối không đưa mã ',
        after: ' cho bất kỳ ai.',
        result: 'NEGATED · Lời khuyên bảo mật',
        explanation:
          'Phủ định yêu cầu chia sẻ. Không tạo cảnh báo chỉ vì có từ OTP.',
      },
      {
        id: 'past',
        label: 'Lời kể quá khứ',
        before: 'Hôm qua có người gọi bảo tôi đọc mã ',
        after: '.',
        result: 'REPORTED · Lời kể lại',
        explanation:
          'Một sự việc đã xảy ra, chưa phải yêu cầu trong cuộc gọi hiện tại.',
      },
    ] as const,
    approaches: [
      [
        'Caller-ID / blacklist',
        'Uy tín số điện thoại; lọc số đã biết.',
        'Danh tiếng số chưa xác định ý định trong hội thoại.',
      ],
      [
        'Báo cáo cộng đồng',
        'Tích lũy thông tin từ người dùng.',
        'Mối đe dọa mới có thể chưa được báo cáo.',
      ],
      [
        'Chỉ từ khóa',
        'Mẫu nhận diện nhanh, dễ dự đoán.',
        'Có thể bỏ lỡ hàm ý hoặc hiểu sai phủ định.',
      ],
      [
        'Pure-LLM wrapper',
        'Hiểu ngữ nghĩa linh hoạt.',
        'Cần bổ sung grounding, deadline và policy an toàn.',
      ],
      [
        'AI hội thoại hiện có',
        'Có thể cảnh báo ngay trong cuộc gọi.',
        'Phạm vi thiết bị, khu vực và cách triển khai khác nhau.',
      ],
      [
        'CallShield VN',
        'Ngữ cảnh Việt + trích dẫn + policy xác định.',
        'Chỉ trong môi trường gọi được hỗ trợ, có đồng thuận.',
      ],
    ],
    references: [
      {
        id: 'R1',
        title:
          'VnEconomy · Thiệt hại lừa đảo trực tuyến VN 2025 (>8.000 tỷ đồng)',
        href: 'https://en.vneconomy.vn/cyberattack-damage-far-exceeds-traditional-crime-losses.htm',
      },
      {
        id: 'R2',
        title: 'Bộ Công an · 25 kịch bản lừa đảo trên không gian mạng 2026',
        href: 'https://mps.gov.vn/bai-viet/nang-cao-canh-giac-truoc-25-kich-ban-lua-dao-tren-khong-gian-mang-nam-2026-1788865614',
      },
      {
        id: 'R3',
        title:
          'Hiệp hội An ninh mạng Quốc gia (NCA) · Khảo sát lừa đảo 2024 (62,08%)',
        href: 'https://www.mps.gov.vn/bai-viet/hiep-hoi-an-ninh-mang-quoc-gia-chinh-thuc-ra-mat-phan-mem-phong-chong-lua-dao-ntrust-d2-t40454',
      },
      {
        id: 'R4',
        title:
          'GSMA · ASEAN Consumer Scam Report 2025 (52% tiếp cận qua kênh thoại)',
        href: 'https://www.gsma.com/solutions-and-impact/connectivity-for-good/external-affairs/gsma-resources/asean-consumer-scam-report-2025/',
      },
      {
        id: 'R5',
        title:
          'Báo Đồng Nai / Đại Đoàn Kết · Vụ giả danh Công an xã cập nhật VNeID (-350 triệu, 11/2026)',
        href: 'https://daidoanket.vn/dong-nai-gia-danh-cong-an-huong-dan-cap-nhat-vneid-lua-dao-chiem-doat-350-trieu-dong.html',
      },
      {
        id: 'R6',
        title: 'Truecaller · Danh sách spam & AI Call Scanner',
        href: 'https://support.truecaller.com/support/solutions/articles/81000392347-what-is-spam-',
      },
      {
        id: 'R7',
        title: 'Google · Phone Scam Detection và phạm vi hỗ trợ khu vực',
        href: 'https://support.google.com/phoneapp/answer/15654065?hl=en',
      },
    ] as const,
    pipeline: [
      {
        title: 'Nghe & STT v2',
        metric: '143,7 ms p50',
        body: 'Micro 16 kHz PCM qua WebSocket có đồng thuận tới Google Cloud Streaming STT v2 (vi-VN), tách riêng lời người gọi và bạn.',
        detail:
          'p50 đo độ trễ hoàn tất lời thoại sau khi dứt câu (6,22% WER trên 11 clip đơn luồng; 9,12% toàn bộ 12 clip).',
      },
      {
        title: 'Che PII & Gom lượt',
        metric: '180 ms coalesce',
        body: 'Che các mẫu OTP, CCCD, số tài khoản đã cấu hình trước khi gửi LLM; gom lượt thoại mới trong ngân sách quyết định 2.000 ms.',
        detail:
          'Giảm rủi ro lộ số nhạy cảm sang LLM; không phải cam kết xóa 100% mọi thông tin cá nhân.',
      },
      {
        title: 'AI hiểu ngữ cảnh',
        metric: '1.760 → 305 tokens',
        body: 'Node extract (LangGraph JS 1.7.5) gọi Gemini Flash-Lite Compact v2.1 nhận diện ý định và trích xuất câu nói làm căn cứ.',
        detail:
          'Thử nghiệm schema v2 warm ghi nhận ~1,03–1,40 s. Nếu ngân sách thời gian còn lại < 350 ms, hệ thống bỏ qua LLM và chuyển trạng thái DEGRADED.',
      },
      {
        title: 'Kiểm chứng & Policy',
        metric: '100% khớp span (n=6)',
        body: 'Validator kiểm tra câu trích dẫn khớp nguyên văn, người nói và phủ định/lời kể. Policy xác định quyết định INFO / CAUTION / WARNING / CRITICAL.',
        detail:
          'AI không tự phát cảnh báo đỏ. Khớp span xác nhận chuỗi tồn tại trong transcript, không chứng minh nội dung nói là sự thật.',
      },
      {
        title: 'Đối chiếu kênh chính thức',
        metric: '< 1,5 s bất đồng bộ',
        body: 'Chạy song song sau cảnh báo nhanh qua 2 công cụ allowlist (curated_knowledge & curated_routes) tra cứu 9 thẻ kiến thức và 9 kênh xác minh đã duyệt.',
        detail:
          'Chỉ hiển thị nguồn còn hiệu lực và khớp checksum, giúp người dùng tự gọi lại kiểm chứng độc lập.',
      },
    ] as const,
    labGroups: [
      {
        title: '3 tình huống rủi ro',
        kind: 'threat',
        scenarios: [
          {
            id: 'police-impersonation',
            watch: 'Theo dõi mạo danh, giữ bí mật và yêu cầu chuyển tiền.',
          },
          {
            id: 'family-emergency',
            watch: 'Kiểm tra áp lực viện phí và hướng dẫn xác minh người thân.',
          },
          {
            id: 'scholarship-fee',
            watch:
              'Quan sát mức cảnh báo khi có phí chưa xác minh và hạn chót.',
          },
        ],
      },
      {
        title: '5 ca kiểm soát ngữ cảnh & sự cố',
        kind: 'control',
        scenarios: [
          {
            id: 'otp-negation',
            watch: 'Lời nhắc bảo mật không trở thành yêu cầu cung cấp OTP.',
          },
          {
            id: 'reported-scam',
            watch: 'Phân biệt câu chuyện cũ với yêu cầu hiện tại.',
          },
          {
            id: 'speaker-correction',
            watch: 'Thông tin đính chính cập nhật hoặc rút nhận định trước.',
          },
          {
            id: 'insufficient-evidence',
            watch: 'Dấu hiệu yếu không tự động thành kết luận nguy hiểm.',
          },
          {
            id: 'ai-degraded',
            watch:
              'Trạng thái suy giảm màu slate; thiếu kết quả không có nghĩa an toàn.',
          },
        ],
      },
    ] as const,
    minhHoaPhanTichHoiThoai: 'Minh họa phân tích hội thoại',
    hoiThoaiBangChungQuyetDinh: 'Hội thoại → bằng chứng → quyết định',
    minhHoaTuongTacKhongPhaiKetQuaAi:
      'Minh họa tương tác · không phải kết quả AI trực tiếp',
    chonMinhHoaCuocGoi: 'Chọn minh họa cuộc gọi',
    nguoiGoiLuongRieng: 'Người gọi · luồng riêng',
    banLuongRieng: 'Bạn · luồng riêng',
    groundedQuoteSpan: 'Grounded Quote Span',
    trichNguyenVanTuLuongNguoiGoiOTren:
      'Trích nguyên văn từ luồng người gọi ở trên',
    quyTacMinhHoa: 'Quy tắc minh họa:',
    cungTuKhoaKhacYDinh: 'Cùng từ khóa, khác ý định',
    text: '“',
    otp: 'OTP',
    text2: '”',
    viDuTinhDeGiaiThichNguCanhCa:
      'Ví dụ tĩnh để giải thích ngữ cảnh. Cả ba câu đều chứa “OTP”; không chạy suy luận AI tại đây.',
    namBuocXuLy: 'Năm bước xử lý',
    momoFintechHackathon2026: 'MoMo FinTech Hackathon 2026',
    beforeMoneyMovesWordsDo: 'Before money moves, words do.',
    nhanRaThaoTungTaiChinhNgayTrongHoi:
      'Nhận ra thao túng tài chính ngay trong cuộc gọi của bạn.',
    callshieldChiRaCauNoiDangChuYGiai:
      'CallShield chỉ ra câu nói đáng chú ý, giải thích dấu hiệu và giúp bạn xác minh trước khi hành động — trong cuộc gọi được hỗ trợ, có đồng thuận.',
    goiThuTrenHaiThietBi: 'Gọi thử trên hai thiết bị',
    metric8TinhHuongDungMicKhiThuTrucTiep:
      '8 tình huống · Dùng mic khi thử trực tiếp · Không giao dịch tiền thật',
    ketQuaFeasibilityCoKiemSoat: 'Kết quả feasibility có kiểm soát',
    metric158S: '1.58 s',
    medianE2eMucTieu30S: 'Tốc độ phản hồi cảnh báo',
    metric66: '6/6',
    quyetDinhTrenAmThanhLive: 'Nhận diện đúng cuộc gọi trực tiếp',
    metric100: '100%',
    trichDanKhopNguyenVan: 'Trích dẫn chính xác lời thoại',
    metric00340038: '~$0.035',
    uocTinhPhutBaoVe: 'Chi phí bảo vệ mỗi phút gọi',
    benchmarkLichSu29112026KhongPhaiDo:
      'Benchmark lịch sử 29/11/2026, không phải độ chính xác dân số. *Kiểm tra trích dẫn, không xác minh sự thật. Chi tiết và ngoại lệ ở Hồi 3.',
    hoi4LiveChallengeLab: 'Hồi 4 · Live Challenge Lab',
    dungChiDoc: 'Đừng chỉ đọc.',
    hayThuThachHeThong: 'Hãy thử thách hệ thống.',
    thuCaKhaNangCanhBaoLanKhaNang:
      'Thử cả khả năng cảnh báo lẫn khả năng giữ lại phán đoán. Trong chế độ chạy trực tiếp, người gọi AI hội thoại bằng tiếng Việt; chế độ mô phỏng được ghi rõ khi vào tình huống.',
    loTrinhThuChoGiamKhao: 'Lộ trình thử cho giám khảo',
    metric1ThuApLuc: '1 · Thử áp lực',
    giaDanhCongAnTimTrichDanDanToi:
      'Giả danh công an: tìm trích dẫn dẫn tới cảnh báo.',
    metric2ThuNguCanh: '2 · Thử ngữ cảnh',
    loiNhacOtpXemHeThongXuLyPhu: 'Lời nhắc OTP: xem hệ thống xử lý phủ định.',
    metric3ThuSuCo: '3 · Thử sự cố',
    aiGianDoanKiemTraThongBaoVaGioi:
      'AI gián đoạn: kiểm tra thông báo và giới hạn.',
    nguonDeKiemChung: 'Nguồn để kiểm chứng',
    nguonCongKhaiKiemTraNgay02122026:
      'Nguồn công khai kiểm tra ngày 02/12/2026. Không hàm ý đối tác hay bảo chứng từ MoMo và các tổ chức được nhắc đến.',
    text3: '[',
    text4: ']',
    banGiuQuyenQuyetDinhCallshieldGiupBanCo:
      'Bạn giữ quyền quyết định. CallShield giúp bạn có thêm thời gian và căn cứ để xác minh.',
    hoi1KhoangTrongTruocGiaoDich: 'Hồi 1 · Khoảng trống trước giao dịch',
    viChuaMo: 'Ví chưa mở.',
    apLucDaBatDau: 'Áp lực đã bắt đầu.',
    giaDanhCongAnTinNguoiThanCapCuu:
      'Giả danh công an, tin người thân cấp cứu, phí học bổng hay yêu cầu OTP: những câu chuyện khác nhau cùng thu hẹp cơ hội kiểm chứng của người nghe.',
    metric8NghinTy: '₫8 nghìn tỷ+',
    metric8TyPrefix: '',
    metric8TySuffix: '+ tỷ đồng',
    thietHaiLuaDaoTrucTuyenTaiVietNam:
      'Thiệt hại lừa đảo trực tuyến tại Việt Nam năm 2025, theo số liệu Bộ Công an được VnEconomy dẫn lại.',
    trenCacKenhLuaDaoTrucTuyenKhongPhai:
      'Trên các kênh lừa đảo trực tuyến; không phải thiệt hại riêng qua giọng nói hay TAM của CallShield.',
    danhNghiaCoQuan: 'Danh nghĩa cơ quan',
    deDoaPhapLyYeuCauChuyenTien: 'Đe dọa pháp lý, yêu cầu chuyển tiền.',
    nguoiThanCapCuu: 'Người thân cấp cứu',
    tinTaiNanGiaGiucDongVienPhi: 'Tin tai nạn giả, giục đóng viện phí.',
    coHoiHocTap: 'Cơ hội học tập',
    yeuCauThanhToanHocPhiChuaXacMinh:
      'Yêu cầu thanh toán học phí chưa xác minh.',
    chiemMaXacThuc: 'Chiếm mã xác thực',
    muonCoXacMinhDeLayOtpMatKhau: 'Mượn cớ xác minh để lấy OTP, mật khẩu.',
    transferTimelineGap: 'Điểm mù trước giao dịch',
    hanhTrinhKhaiNiemCacLopBaoVeTai:
      'Hành trình khái niệm. Các lớp bảo vệ tài chính có thể hoạt động ở nhiều bước.',
    metric1: '1',
    cuocGoiDen: 'Cuộc gọi đến',
    metric2: '2',
    apLucYeuCauTien: 'Áp lực & yêu cầu tiền',
    coHoiCanThiepCuaCallshield: 'Cơ hội can thiệp của CallShield',
    metric3: '3',
    moViNganHang: 'Mở ví / ngân hàng',
    metric4: '4',
    xacNhanChuyenTien: 'Xác nhận chuyển tiền',
    cuocTroChuyenBenNgoaiUngDungThanhToan:
      'Cuộc trò chuyện bên ngoài ứng dụng thanh toán có thể tác động đến quyết định trước khi hệ thống nhìn thấy giao dịch.',
    cacNhomNhuCauMinhHoa: 'Các nhóm nhu cầu minh họa',
    phuHuynhLoLang: 'Phụ huynh lo lắng',
    canThoiGianGoiLaiChoNguoiThan: 'Cần thời gian gọi lại cho người thân.',
    nguoiTimCoHoi: 'Người tìm cơ hội',
    canKiemChungKhoanPhiVaHanChot: 'Cần kiểm chứng khoản phí và hạn chót.',
    toChucHopPhap: 'Tổ chức hợp pháp',
    canLoiNhacBaoMatDuocHieuDung: 'Cần lời nhắc bảo mật được hiểu đúng.',
    cacHinhMauNhuCauKhongPhaiNguoiTham:
      'Các hình mẫu nhu cầu, không phải người tham gia nghiên cứu hay lời chứng thực.',
    cungTuKhoa: 'Cùng từ khóa.',
    khacYDinh: 'Khác ý định.',
    motBoLocThayOtpMotHeThongBao:
      'Một bộ lọc thấy “OTP”. Một hệ thống bảo vệ cần hiểu ai đang nói, nói để làm gì, có phủ định hay kể lại không.',
    metric842: '84.2%',
    criticalRecall1619: 'critical recall · 16/19',
    metric571: '5.71%',
    falseCritical235: 'false-critical · 2/35',
    baselineRulesOnlyTren60HoiThoaiTongHop:
      'Baseline rules-only trên 60 hội thoại tổng hợp đóng băng: bỏ sót 3/19 ca critical, báo critical nhầm 2/35 ca benign. Không phải kết quả hybrid hoặc số liệu đối thủ.',
    hoi2MotLopBaoVeBoSung: 'Hồi 2 · Một lớp bảo vệ bổ sung',
    moiLopNhinThay: 'Mỗi lớp nhìn thấy',
    motPhanCauChuyen: 'một phần câu chuyện.',
    callerIdCongDongVaAiHoiThoaiDeu:
      'Caller-ID, cộng đồng và AI hội thoại đều có giá trị. CallShield tập trung vào ngữ cảnh tài chính tiếng Việt và bằng chứng có thể kiểm tra.',
    soSanhHuongKienTrucKhongPhaiKiemThu:
      'So sánh hướng kiến trúc, không phải kiểm thử hay xếp hạng nhà cung cấp.',
    cachTiepCan: 'Cách tiếp cận',
    theManh: 'Thế mạnh',
    phamViCanHieu: 'Phạm vi cần hiểu',
    truecaller: 'Truecaller',
    danhSachSpamDuaTrenBaoCaoCongDong:
      'Danh sách spam dựa trên báo cáo cộng đồng. Đây là một khả năng công khai, không phải toàn bộ sản phẩm.',
    ntrust: 'nTrust',
    ungDungCuaHiepHoiAnNinhMangQuoc:
      'Ứng dụng của Hiệp hội An ninh mạng quốc gia, kiểm tra số điện thoại, tài khoản, website và QR với dữ liệu chống lừa đảo.',
    googlePixel: 'Google Pixel',
    scamDetectionCanhBaoTrongCuocGoiXuLy:
      'Scam Detection cảnh báo trong cuộc gọi, xử lý trên thiết bị được hỗ trợ. Việt Nam chưa có trong danh sách quốc gia công bố, kiểm tra ngày 02/12/2026.',
    hoi3HieuBangAiCanThiepBangQuy:
      'Hồi 3 · Hiểu bằng AI, can thiệp bằng quy tắc',
    aiUnderstands: 'AI understands.',
    rulesGovern: 'Rules govern.',
    aiDienGiaiValidatorKiemTraPolicyQuyetDinh:
      'AI diễn giải. Validator kiểm tra. Policy quyết định cảnh báo và chọn hướng dẫn xác minh. Mở từng bước để xem trách nhiệm và giới hạn.',
    doDuocGi: 'Đo được gì,',
    noiDungDieuDo: 'nói đúng điều đó.',
    ketQuaFeasibilityNgay29112026MauKiem:
      'Kết quả feasibility ngày 29/11/2026. Mẫu kiểm thử có kiểm soát; chưa phải độ chính xác ngoài thực tế hay xác nhận lại toàn bộ engine v2.1.',
    medianT0T3MucTieu30S: 'median T0 → T3 · mục tiêu < 3.0 s',
    quyetDinhDung4Critical2Benign: 'quyết định đúng · 4 critical, 2 benign',
    metric1111: '11/11',
    robustnessChecks0FalseSafeTrongSuite:
      'robustness checks · 0 false-safe trong suite',
    trichDanKhopNguyenVanTrongCauHinhDa:
      'trích dẫn khớp nguyên văn trong cấu hình đã thử',
    phuongPhapDoNgoaiLeVaPhienBan: 'Phương pháp đo, ngoại lệ và phiên bản',
    nguonFeasibilityTestsTestSummaryMdVaReportsFeasibility:
      'Nguồn: feasibility-tests/TEST_SUMMARY.md và reports/feasibility/summaries/executive_summary.md (29/11/2026). 60 hội thoại tổng hợp đóng băng cho baseline; 12 clip STT; 6 luồng âm thanh qua cloud cho E2E; 11 kiểm tra lỗi, injection, thu hồi đồng thuận; 6 kiểm tra consent/JWT.',
    e2eT0T3Median15788MsBon:
      'E2E T0 → T3: median 1,578.8 ms. Bốn clip hoàn tất trong 1.12–1.64 s; hai ngoại lệ 3.53 s và 4.75 s liên quan hàng đợi nhà cung cấp. Median không phải p95 hay cam kết mọi cuộc gọi.',
    sttP501437MsLaDoTreHoan:
      'STT p50 143.7 ms là độ trễ hoàn tất lời thoại. Không cộng các phép đo thành E2E mới. 100% grounding chỉ xác nhận trích dẫn tồn tại trong transcript, không chứng minh transcript đúng, ý nghĩa đúng hay danh tính người gọi.',
    reportCuDeCapTimeout2100MsCau:
      'Report cũ đề cập timeout 2,100 ms. Cấu hình hiện tại là 2,000 ms cho quyết định và 180 ms coalesce. Benchmark cũ không tự động chứng minh v2.1 đạt cùng kết quả. Chưa đo giảm thiệt hại tài chính thực tế.',
    camKetVePhamVi: 'Cam kết về phạm vi',
    callshieldLam: 'CallShield làm',
    phanTichKhiDuDongThuanCoTheDung:
      'Phân tích khi đủ đồng thuận; có thể dừng bảo vệ.',
    cloudSttNhanAmThanhCheMauPiiDuoc:
      'Cloud STT nhận âm thanh; che mẫu PII được hỗ trợ trước LLM.',
    giaiThichBangTrichDanVaGoiYXac:
      'Giải thích bằng trích dẫn và gợi ý xác minh độc lập.',
    capNhatNhanDinhKhiCoBangChungMoi:
      'Cập nhật nhận định khi có bằng chứng mới.',
    callshieldKhongLam: 'CallShield không làm',
    khongPhatHienDeepfakeHayXacThucDanhTinh:
      'Không phát hiện deepfake hay xác thực danh tính.',
    khongAmThamNgheCuocGoiDiDongHoac:
      'Không âm thầm nghe cuộc gọi di động hoặc Zalo.',
    khongTuChanGiaoDichNganHang: 'Không tự chặn giao dịch ngân hàng.',
    khongKetLuanAnToanKhiAiGianDoan: 'Không kết luận an toàn khi AI gián đoạn.',
    degradedPhanTichTamGianDoan: 'DEGRADED · Phân tích tạm gián đoạn',
    chuaDuKetQuaDeDanhGiaTrangThai:
      'Chưa đủ kết quả để đánh giá. Trạng thái slate trung tính, không dùng xanh lá để chứng nhận an toàn.',
    motDiemDung: 'Một điểm dừng',
    truocKhiChuyenTien: 'trước khi chuyển tiền.',
    huongTichHopFintechDeXuatPhongGoiOpt:
      'Hướng tích hợp FinTech đề xuất: phòng gọi opt-in → cảnh báo có bằng chứng → hướng dẫn gọi lại qua kênh chính thức trước giao dịch. Cần thỏa thuận tích hợp, quyền truy cập và đánh giá riêng; chưa phải tích hợp MoMo.',
    metric0033800382: '~$0.0338–$0.0382',
    uocTinhChoMotPhutDuocBaoVe: 'Ước tính cho một phút được bảo vệ.',
    giaDinhChiPhi: 'Giả định chi phí',
    reportCompactV200320SttHaiLuong0:
      'Report compact v2: $0.0320 STT hai luồng + $0.0018 LLM = $0.0338/phút. Bản tổng hợp: $0.0320 STT + $0.00618 LLM = $0.03818/phút. Khác giả định LLM; không phải khoảng giá nhà cung cấp cam kết. LiveKit Build được tính $0; chưa gồm caller-agent, TTS, hosting, thuế hay vận hành.',
    redesign: {
      openBracket: '[',
      closeBracket: ']',
      percentSign: '%',
      secondsUnit: ' s',
      dollarPrefix: '$',
      problemActLabel: '01 · Thị trường & Vấn đề thực tế',
      problemTitleLine1: 'Ví chưa mở.',
      problemTitleLine2: 'Áp lực đã bắt đầu trong cuộc gọi.',
      problemIntro:
        'Kẻ gian thao túng quyết định bằng lời nói trước khi nạn nhân mở ứng dụng ngân hàng.',
      caseImageAlt:
        'Minh họa tình huống phụ huynh tại Đồng Nai chịu áp lực từ cuộc gọi giả danh Công an xã, với lá chắn CallShield can thiệp trước thao tác ví điện tử.',
      vectorsTitle: '4 kịch bản thao túng phổ biến',
      marketCardsAria: 'Ba số liệu thị trường độc lập về lừa đảo tại Việt Nam',
      competitorActLabel: '02 · Đối thủ & Khoảng trống bảo vệ',
      competitorTitleLine1: 'Chặn số rác ở đầu vào. Soát tài khoản ở đầu ra.',
      competitorTitleLine2: 'CallShield bảo vệ đúng khoảng trống ở giữa.',
      competitorIntro:
        'Các lớp bảo vệ trước cuộc gọi và lúc chuyển tiền đều quan trọng — nhưng khi cuộc gọi đang diễn ra, vẫn thiếu một lớp hiểu ngữ cảnh tiếng Việt.',
      insightLabel: 'Cách CallShield giải bài toán trong cuộc gọi',
      insightTitleLine1: 'Hiểu đúng ý định,',
      insightTitleLine2: 'không chỉ bắt từ khóa.',
      insightBody:
        'Để cảnh báo kịp lúc mà không báo nhầm lời nhắc hợp pháp, CallShield phân tích ngữ cảnh thay vì quét chữ. Thử 3 câu cùng chứa “OTP” bên cạnh:',
      baselineRecallDesc: 'critical recall (16/19 ca) khi chỉ dùng rules',
      baselineFalseDesc: 'báo động giả (2/35 ca an toàn)',
      baselineCaption:
        'Tập 60 hội thoại tổng hợp đóng băng (19 critical · 35 an toàn · 6 biên/cảnh báo nhẹ) — baseline rules-only nội bộ.',
      archActLabel: '03 · Kiến trúc hiện tại & Kiểm chứng',
      archTitle: 'AI hiểu ngữ cảnh. Quy tắc giữ quyền cảnh báo.',
      archSubtitle:
        'Hai luồng LangGraph JS 1.7.5 tách biệt: cảnh báo nhanh dưới 2 giây và đối chiếu kênh chính thức bất đồng bộ. Chọn từng bước để xem chi tiết.',
      archZoneIntake: 'Đầu vào có đồng thuận',
      archZoneCore: 'Luồng nhanh · LangGraph (< 2.000 ms)',
      archZoneAsync: 'Luồng bất đồng bộ (< 1.500 ms)',
      archFailsafeLabel: 'Cơ chế suy giảm minh bạch:',
      archFailsafeBody:
        'Khi ngân sách còn lại < 350 ms hoặc nhà cung cấp gián đoạn, hiển thị trạng thái DEGRADED trung tính — tuyệt đối không kết luận an toàn giả.',
      midCtaEyebrow: 'Kiểm chứng trực tiếp trên bản chạy thật',
      midCtaTitle:
        'Thử ngay luồng STT → Gemini → Policy bằng giọng nói của bạn',
      midCtaAction: 'Mở Self-Test ngay',
      bizActLabel: '04 · Kinh doanh & Lộ trình',
      roadmapEyebrow: 'Khi nào triển khai & mở rộng?',
      roadmapTitle: 'Lộ trình theo cổng kiểm chứng thực tế',
      roadmapCaption:
        'Chỉ mở rộng sang bước kế tiếp khi đạt chỉ số đo lường ở giai đoạn trước.',
      labActLabel: '05 · Live Challenge Lab',
      labIntroBefore: 'Chọn 1 trong 8 tình huống để vào thẳng phòng thử (nhãn ',
      labIntroBold: '1–3',
      labIntroAfter: ' là lộ trình gợi ý nhanh cho giám khảo).',
      openAllScenarios: 'Mở thư viện 8 tình huống',
      caseLossPill: '-350 triệu đồng',
      caseStepsAria: 'Diễn biến vụ việc giả danh Công an xã tại Đồng Nai',
      defenseStagesAria: 'Ba giai đoạn phòng vệ chống lừa đảo',
      defenseOurBadge: 'CallShield lấp khoảng trống',
      defenseStrengthLabel: 'Làm được:',
      defenseLimitLabel: 'Giới hạn:',
      archDiagramAria: 'Sơ đồ kiến trúc tương tác 5 bước của CallShield VN',
      bizRolesAria: 'Ba vai trò trong hệ sinh thái triển khai',
      roadmapAria: 'Lộ trình phát triển và mở rộng theo cổng kiểm chứng',
      latencyChartTitle: 'Độ trễ thực đo vs. Mục tiêu 3,0 s',
      latencyChartBadge: '1,58 s trung vị',
      latencyChartCaption:
        '6 luồng live (29/11/2026): 4/6 clip đạt 1,12–1,64 s; 2 ngoại lệ hàng đợi 3,53 s & 4,75 s.',
      latencyChartAria:
        'Biểu đồ độ trễ thực đo: STT p50 0,14 giây, Gemini AI 1,25 giây, Policy 0,19 giây, trung vị E2E 1,58 giây so với mục tiêu 3,0 giây (có 2 ngoại lệ 3,53 giây và 4,75 giây).',
      latencyPill1Num: '6/6',
      latencyPill1Text: ' quyết định đúng (n=6 live)',
      latencyPill2Num: '11/11',
      latencyPill2Text: ' robustness · 0 false-safe',
      latencyPill3Num: '100%',
      latencyPill3Text: ' khớp span transcript (n=6)',
      methodologyBullets: [
        'Tập đo 29/11/2026: 60 hội thoại tổng hợp (baseline), 12 clip STT, 6 luồng live E2E, 11 ca robustness.',
        'E2E T0→T3 trung vị 1.578,8 ms (4/6 clip 1,12–1,64 s; 2 ngoại lệ 3,53 s & 4,75 s do hàng đợi cloud).',
        'STT p50 143,7 ms đo riêng độ trễ chốt câu sau khi dứt lời — không cộng cơ học thành E2E.',
        'Cấu hình hiện tại: ngân sách quyết định 2.000 ms, coalesce 180 ms, schema v2.1. Chưa đo giảm thiệt hại thực tế.',
      ],
      costChartTitle: 'Chi phí biến đổi / phút bảo vệ',
      costChartBadge: '$0,034–$0,038',
      costChartCaption:
        'Tương đương ~950–1.000 ₫/phút (ước tính ~25k ₫/USD). Biểu đồ dưới là kịch bản tổng hợp $0,03818/phút.',
      costChartAria:
        'Biểu đồ cơ cấu chi phí kịch bản tổng hợp $0,03818/phút: 83,8% Google Streaming STT ($0,0320) và 16,2% Gemini LLM ($0,00618).',
      costFallback: '83,8% / 16,2%',
      costCenterVal: '83,8%',
      costCenterLabel: 'STT',
      costSummary: 'Giả định chi phí & khoản chưa tính',
      costAssumptionsBody:
        'Kịch bản tổng hợp: $0,0320 STT 2 luồng (83,8%) + $0,00618 LLM (16,2%) = $0,03818/phút. Bản compact v2: $0,0320 STT (94,7%) + $0,0018 LLM (5,3%) = $0,0338/phút. Chưa gồm hạ tầng truyền dẫn, TTS, hosting, hỗ trợ vận hành hay thuế.',
    },
  },
  selfTestLive: {
    minimizeAlert: 'Thu gọn cảnh báo',
    expandAlert: 'Mở rộng cảnh báo',
    phoneReady: 'Sẵn sàng',
    phoneYourTurn: 'Đến lượt bạn nói · Micro đang mở',
    phoneListening: 'Đang nghe bạn nói…',
    phoneMuted: 'Micro đang tắt',
    micMuted: 'Micro đang tắt · Bật micro để trả lời',
    completed: 'Cuộc gọi đã kết thúc',
    replay: 'Thử lại',
    chooseScenario: 'Chọn tình huống khác',
    enableReplyMic: 'Bật micro để trả lời',
    pauseReplyMic: 'Tạm tắt micro',
    connecting: 'Đang kết nối…',
    reconnecting:
      'Đang kết nối lại. Micro đã tắt; chờ kết nối rồi bắt đầu lại cuộc gọi.',
    ready: 'Sẵn sàng. Bắt đầu cuộc gọi để mở micro.',
    startTest: 'Bắt đầu kiểm tra',
    interactiveAgentMode: 'AI đối thoại tương tác',
    fixedScriptMode: 'Kịch bản mẫu',
    callerModeLabel: 'Chế độ người gọi',
    liveTestTitle: 'Kiểm tra cuộc gọi trực tiếp',
    startingShort: 'Đang mở micro…',
    connectingShort: 'Đang kết nối…',
    starting: 'Đang mở micro và kết nối cuộc gọi…',
    running: 'Micro đang truyền âm thanh; AI phân tích định kỳ.',
    callerSpeaking: () => 'Người gọi đang nói',
    generating: 'Người gọi đang chuẩn bị lời đáp…',
    simulatorError:
      'Người gọi AI hoặc âm thanh bị gián đoạn. Bạn có thể thử lại lời thoại hoặc kết thúc cuộc gọi.',
    transcriptPending:
      'Lời đáp đang được chép lại hoặc vừa thay đổi. Hãy đợi bản chép lời hoàn tất rồi thử lại người gọi AI.',
    waitingUser:
      'Đến lượt bạn. Hãy trả lời tự nhiên; lời thoại tiếp theo sẽ phát khi bạn ngừng nói.',
    userSpeaking: 'Đang nghe câu trả lời của bạn…',
    nextTurn: 'Tôi đã nói xong',
    finished: 'Đã hết lời thoại mẫu. Bạn có thể kết thúc cuộc gọi.',
    finishTest: 'Kết thúc kiểm tra',
    stopping: 'Đang hoàn tất phân tích và lưu báo cáo…',
    stopped: 'Đã dừng thu âm.',
    error: 'Kết nối cuộc gọi bị gián đoạn. Chưa có đánh giá mới.',
    serverBusy:
      'Máy chủ đang đủ số cuộc gọi đồng thời. Micro chưa bật. Vui lòng thử lại sau khi một cuộc gọi kết thúc.',
    muteMic: 'Tắt micro',
    unmuteMic: 'Bật micro',
    muteSpeaker: 'Tắt âm thanh người gọi',
    unmuteSpeaker: 'Bật âm thanh người gọi',
    notice: 'Dùng tai nghe và chỉ nói dữ liệu hư cấu.',
  },
  engineTest: {
    continuousTitle: 'Kiểm thử liên tục',
    continuousStart: 'Bắt đầu liên tục',
    continuousStop: 'Dừng và giữ báo cáo',
    continuousStarting: 'Đang mở micro và kết nối…',
    continuousStopping: 'Đang hoàn tất phân tích cuối…',
    continuousRunning:
      'Micro đang truyền liên tục; transcript STT cập nhật bên dưới.',
    continuousStopped: 'Đã dừng thu âm. Báo cáo được giữ trong phiên.',
    continuousFailure:
      'Kiểm thử liên tục chưa hoàn tất. Kiểm tra quyền micro, kết nối và dịch vụ streaming STT.',
    continuousInterval: 'Chu kỳ phân tích',
    continuousSeconds: ' giây',
    continuousNotice: `Dùng tai nghe để giọng người gọi không lọt vào micro. Micro truyền liên tục tối đa ${CONVERSATION_DURATION_MS / 60000} phút. Người gọi AI kết thúc sớm khi cuộc trao đổi đã xong, hoặc sau tối đa ${MAX_CALLER_TURNS} lượt người gọi. Sau mỗi câu, hãy trả lời; lời thoại kế tiếp phát khi bạn ngừng nói. Có thể bấm “Tôi đã nói xong” để chuyển lượt thủ công.`,
    diagnosticsConsent:
      'Tôi đồng ý lưu chẩn đoán chi tiết trong phiên: đầu vào model, phản hồi thô, validation, state và policy. Nội dung có thể chứa lời nói của tôi; chỉ dùng dữ liệu hư cấu.',
    diagnosticDetails: 'Chẩn đoán chi tiết của lần gọi',
    noDiagnosticData: 'Chưa có dữ liệu.',
    diagnosticInput: 'Đầu vào model',
    diagnosticRaw: 'Phản hồi model thô',
    diagnosticCanonical: 'Kết quả chuẩn hóa',
    diagnosticValidation: 'Validation',
    diagnosticBefore: 'State trước',
    diagnosticAfter: 'State sau',
    diagnosticPolicy: 'Quyết định policy',
    diagnosticJob: 'Job ID',
    diagnosticFinish: 'Lý do kết thúc',
    diagnosticTiming: 'Thời gian chu kỳ và quyết định (ms)',
    degradedDiagnostic:
      'Đã dùng xử lý suy giảm; xem lỗi và validation trước khi diễn giải kết quả.',
    noDegradedDiagnostic: 'Không dùng xử lý suy giảm.',
    back: 'Self-Test ',
    title: 'Engine test',
    intro:
      'Kiểm thử trực tiếp pipeline backend bằng kịch bản, văn bản hoặc micro. Kết quả và traces bên dưới đến từ phiên chạy thực tế. ',
    missing:
      'Không thể truy cập phiên này. Phiên có thể đã hết hạn hoặc bị xóa. Hãy tạo phiên mới. ',
    script: 'Kịch bản ',
    police: 'Giả danh công an',
    otp: 'OTP và câu phủ định',
    consent:
      'Tôi đồng ý gửi lời đáp và âm thanh micro (khi sử dụng) tới các dịch vụ AI để xử lý trong phiên kiểm thử này. ',
    micNotice:
      'Chế độ liên tục mở micro khi bạn bấm Bắt đầu liên tục và đóng khi Dừng. Bạn cũng có thể nhập lời đáp hoặc giữ nút micro trong chế độ thủ công. ',
    launchFailed:
      'Không tạo được phiên backend. Kiểm tra dịch vụ và cấu hình chế độ replay_real_pipeline, rồi thử lại. ',
    deleted: 'Đã dừng và xóa phiên.',
    scriptLabel: 'Kịch bản: ',
    statusLabel: ' · Trạng thái: ',
    connectionLabel: ' · Kết nối:',
    modeNotice:
      'Chọn liên tục để trò chuyện với người gọi AI và trả lời qua micro, hoặc dùng các điều khiển thủ công bên dưới. ',
    accessEnded: 'Phiên không còn truy cập được. Tạo phiên mới để tiếp tục. ',
    retry: 'Thử lại lệnh ',
    newRun: 'Tạo phiên mới ',
    purge: 'Dừng và xóa phiên ',
    purgeFailed: 'Không xóa được phiên. Hãy thử lại.',
    noTranscript: 'Chưa có transcript. Phát câu tiếp theo hoặc gửi lời đáp.',
    separator: ' ·',
    msSeparator: ' ms ·',
    noDecision: 'Chưa có quyết định.',
    withdrawn: 'Đã rút cảnh báo: bằng chứng không còn hợp lệ. ',
    historicalDecision: 'Quyết định lịch sử',
    policyLabel: 'Policy: ',
    reasonsLabel: 'Reason codes: ',
    protectionLabel: 'Trạng thái bảo vệ: ',
    noEvidence: 'Chưa có bằng chứng.',
    quoteOpen: '“',
    quoteClose: '”',
    arrow: ' → ',
    noObservations: 'Chưa có nhận định.',
    evidenceLabel: 'Evidence: ',
    noStages: 'Chưa có trạng thái xử lý.',
    tracesNotice:
      'Metadata của các lần gọi semantic model. Chẩn đoán chi tiết chỉ được lưu khi bạn đồng ý trước khi bắt đầu liên tục; có thể chứa lời nói. Tự cập nhật mỗi 2 giây khi phiên hoạt động. ',
    tracesFailed:
      'Không tải được traces. Kết quả phân tích bên trên vẫn được giữ. ',
    noTraces: 'Chưa có trace được ghi nhận.',
    traceCaption: 'Trace metadata',
    milliseconds: ' ms',
    tokenSeparator: ' / ',
    launching: 'Đang tạo phiên…',
    launch: 'Tạo phiên kiểm thử',
    session: 'Phiên backend',
    space: ' ',
    connected: 'đã kết nối',
    connecting: 'đang kết nối',
    commandFailed: 'Lệnh chưa hoàn tất. Bạn có thể thử lại.',
    transcript: 'Transcript thực tế',
    final: 'final',
    partial: 'partial',
    retracted: ' · retracted',
    unclassified: 'Chưa phân loại',
    finalSeverity: 'Mức độ cuối phiên',
    currentSeverity: 'Mức độ hiện tại',
    empty: '—',
    evidence: 'Bằng chứng',
    observations: 'Nhận định',
    stages: 'Các bước xử lý',
    traces: 'Local traces',
    timeColumn: 'Thời gian / stage',
    statusColumn: 'Trạng thái',
    modelColumn: 'Model',
    promptColumn: 'Prompt version',
    latencyColumn: 'Độ trễ',
    tokenColumn: 'Tokens in / out',
    httpColumn: 'HTTP',
    wireColumn: 'Wire valid',
    errorColumn: 'Lỗi',
  },
  selfTestBackend: {
    readOnlyTitle: 'Chế độ chỉ xem',
    readOnlyDescription:
      'Tab khác đang điều khiển phiên này. Bạn vẫn có thể theo dõi lời thoại và báo cáo, hoặc tạo phiên riêng để kiểm thử.',
    readOnly:
      'Chỉ xem: phiên đang được điều khiển ở tab khác. Bạn vẫn xem được transcript và báo cáo. Hãy tạo phiên riêng để kiểm thử.',
    retryAudio: 'Thử gửi lại bản ghi',
    consentTitle: 'Cho phép phân tích cuộc gọi',
    consentNotice:
      'Khi bắt đầu cuộc gọi, micro truyền âm thanh liên tục đến Google Speech-to-Text; Gemini phân tích lời thoại định kỳ. Chỉ dùng dữ liệu hư cấu, không nói thông tin cá nhân.',
    consentLabel: 'Tôi đồng ý gửi lời thoại để phân tích trong cuộc gọi này.',
    intro:
      'Người gọi AI phản hồi theo lời đáp của bạn và mục tiêu của tình huống. Bắt đầu cuộc gọi để trò chuyện bằng micro và nhận phân tích định kỳ.',
    limitation:
      'Nhân vật và tình huống đều hư cấu. Cảnh báo hỗ trợ bạn tự xác minh yêu cầu trong cuộc gọi.',
    workspace:
      'Lời thoại người gọi AI và lời đáp của bạn được phân tích trong cuộc gọi.',
    catalogue:
      'Các tình huống khả dụng hỗ trợ người gọi AI tương tác, trả lời bằng micro và phân tích hội thoại. Mỗi tình huống có mục tiêu riêng.',
    transcript: 'Mỗi dòng ghi rõ nguồn lời thoại và thời điểm nhận.',
    controls: 'Lời thoại tương tác',
    connecting: 'Đang kết nối để nhận kết quả phân tích…',
    advance: 'Hiện lời người gọi tiếp theo',
    reply: 'Lời đáp của bạn',
    submit: 'Gửi lời đáp',
    micNotice:
      'Giữ nút để ghi âm tối đa 20 giây. Thả để gửi âm thanh đến Google và phân tích bản chép lời.',
    permission: 'Đang xin quyền mic…',
    recording: 'Đang ghi âm…',
    sending: 'Đang chép lời…',
    hold: 'Giữ để ghi âm',
    finish: 'Kết thúc và xem kết quả',
    purge: 'Dừng và xóa phiên',
    micFailed: 'Không thể mở mic. Bạn có thể nhập lời đáp.',
    sttFailed:
      'Chưa xác nhận được bản chép lời. Bạn có thể gửi lại bản ghi, nhập lời đáp hoặc ghi âm lại.',
    purgeFailed: 'Chưa dừng được phiên. Vui lòng thử lại.',
    script: 'Người gọi AI tương tác',
  },
  app: {
    name: 'CallShield VN',
    titleTemplate: '%s | CallShield VN',
    slogan: {
      lead: 'Cuộc gọi đến. ',
      accent: 'Bạn làm chủ.',
    },
    description:
      'Nhận ra dấu hiệu thao túng tài chính trong hội thoại được hỗ trợ.',
    disclaimer:
      'CallShield hỗ trợ nhận biết dấu hiệu thao túng tài chính, không xác minh danh tính người gọi. Bạn giữ quyền quyết định cuối cùng.',
  },
  common: {
    close: 'Đóng',
    retry: 'Thử lại',
    backHome: 'Về trang chủ',
    loading: 'Đang tải nội dung…',
  },
  navigation: {
    breadcrumb: 'Đường dẫn trang',
    problem: 'Thị trường',
    solution: 'Đối thủ',
    howItWorks: 'Kiến trúc',
    business: 'Kinh doanh',
    roadmap: 'Lộ trình',
    privacy: 'Quyền riêng tư',
    trialGuide: 'Hướng dẫn trải nghiệm',
    tryDemoNow: 'Thử demo ngay',
    tryDemoShort: 'Demo ngay',
    home: 'Trang chủ',
    selfTest: 'Trải nghiệm tình huống',
    liveTest: 'Cuộc gọi trực tiếp',
    demoStage: 'Demo tự động',
    brandHome: 'CallShield VN — Trang chủ',
    skipToContent: 'Đến nội dung chính',
    primary: 'Điều hướng chính',
    mobile: 'Điều hướng trên điện thoại',
    open: 'Mở điều hướng',
    title: 'Điều hướng',
    description: 'Chọn trang bạn muốn mở.',
  },
  gateway: {
    titleLead: 'Nhận ra dấu hiệu ',
    titleAccent: 'thao túng tài chính ',
    titleEnd: 'ngay trong cuộc gọi',
    description:
      'CallShield phân tích hội thoại tiếng Việt, chỉ ra câu nói đáng chú ý và giúp bạn xác minh trước khi hành động.',
    trust: [
      'Không ghi âm mặc định',
      'Chỉ phân tích khi đủ điều kiện đồng thuận',
      'Bạn có thể dừng bảo vệ bất cứ lúc nào',
    ],
    selfTest: {
      title: 'Trải nghiệm tình huống',
      description:
        'Chọn tình huống mẫu, nghe người gọi ảo nói từng câu và trả lời bằng mic.',
      cta: 'Khám phá tình huống',
      detail: '1 thiết bị · Hội thoại với người gọi ảo',
    },
    liveTest: {
      title: 'Cuộc gọi trực tiếp',
      description:
        'Tạo phiên, chia sẻ lời mời và chuẩn bị hai thiết bị trước cuộc gọi.',
      cta: 'Thử trên hai thiết bị',
      detail: '2 người · 2 thiết bị',
    },
    demoStage: {
      title: 'Demo tự động',
      description:
        'Theo dõi một tình huống có hướng dẫn với hội thoại, dấu hiệu và bằng chứng.',
      cta: 'Xem demo tự động',
      detail: 'Trình diễn có hướng dẫn',
    },
    comingSoon: 'Sắp có',
    boundaryTitle: 'Phạm vi hoạt động',
    boundary:
      'CallShield chỉ phân tích hội thoại trong cuộc gọi trên CallShield. Sản phẩm không nghe các cuộc gọi điện thoại thông thường hoặc cuộc gọi từ ứng dụng khác.',
    degradedNotice:
      'Một số dịch vụ đang gián đoạn. Bạn vẫn có thể mở các chế độ còn khả dụng.',
    unavailableNotice:
      'Các chế độ trải nghiệm hiện tạm thời không khả dụng. Vui lòng thử lại sau.',
    process: ['Hội thoại', 'Nhận ra dấu hiệu', 'Gợi ý xác minh'],
    processLabel: 'Minh họa cách CallShield hỗ trợ',
    preview: {
      label: 'Minh họa giao diện cuộc gọi',
      call: 'Cuộc gọi trên CallShield',
      clock: '9:41',
      duration: '00:42',
      messages: [
        'Chúng tôi cần xác minh tài khoản của bạn ngay hôm nay.',
        'Nếu không thực hiện, tài khoản có thể bị khóa vĩnh viễn đấy.',
        'Bạn vui lòng cung cấp mã OTP để chúng tôi hỗ trợ.',
      ],
    },
  },
  lab: {
    duration: 'Thời lượng mẫu dự kiến',
    title: 'Khám phá CallShield',
    subtitle:
      'Khám phá các tình huống hội thoại để hiểu cách CallShield nhận ra dấu hiệu rủi ro và gợi ý xác minh.',
    filtersLabel: 'Lọc theo khả năng hỗ trợ',
    all: 'Tất cả',
    filters: {
      risk: 'Tình huống rủi ro',
      context: 'Hiểu ngữ cảnh',
      privacy: 'Quyền riêng tư',
      resilience: 'Lỗi và suy giảm',
      advanced: 'Nâng cao',
    },
    testGoal: 'Điểm đáng chú ý',
    run: 'Khám phá tình huống',
    scenariosLabel: 'Các tình huống trải nghiệm',
    audioSource: {
      synthetic: 'Âm thanh tổng hợp',
      consented_recording: 'Bản ghi có đồng thuận',
      none: 'Không có âm thanh',
    },
    durationPrefix: 'Khoảng ',
    mockNotice:
      'Thư viện tình huống minh họa. Chưa có âm thanh được phát hoặc kết quả phân tích AI.',
    guideTitle: 'Gợi ý từ Khiên',
    guide:
      'Bắt đầu với một tình huống rủi ro, hoặc khám phá cách CallShield phân biệt lời phủ định, lời kể lại và câu đính chính.',
    guideLabel: 'Hướng dẫn',
    loading: 'Đang tải thư viện tình huống…',
    emptyTitle: 'Chưa có tình huống phù hợp',
    emptyDescription: 'Chọn nhóm khác hoặc xem tất cả tình huống.',
    unavailableTitle: 'Không thể tải thư viện tình huống',
    unavailableDescription:
      'Vui lòng thử lại sau. Chưa có hội thoại nào được phân tích.',
    scenarioUnavailable: 'Tình huống chưa khả dụng',
    comingSoon: 'Sắp có',
    comingSoonDescription: 'Sắp có · Đang hoàn thiện',
    degraded:
      'Một số dịch vụ đang gián đoạn. Các tình huống minh họa còn khả dụng vẫn có thể được mở.',
    serviceUnavailable:
      'Dịch vụ trải nghiệm tạm thời không khả dụng. Bạn vẫn có thể xem mô tả tình huống.',
    previewTitle: 'Giới thiệu tình huống',
    previewNotice:
      'Phần trải nghiệm tình huống đang được chuẩn bị. Trang này chưa phát lời thoại, thu âm qua mic hoặc chạy phân tích AI.',
    backToLab: 'Chọn tình huống khác',
    unknownCapability: 'Năng lực khác',
    capabilities: {
      risk: 'Rủi ro',
      impersonation: 'Mạo danh',
      urgency: 'Khẩn cấp',
      context: 'Ngữ cảnh',
      negation: 'Phủ định',
      privacy: 'Quyền riêng tư',
      reported: 'Lời kể lại',
      correction: 'Đính chính',
      conversation: 'Hội thoại',
      uncertainty: 'Bất định',
      evidence: 'Bằng chứng',
      degradation: 'Suy giảm',
      fallback: 'Xử lý gián đoạn',
    },
    scenarios: {
      'police-impersonation': {
        title: 'Giả danh công an',
        summary:
          'Người gọi tự xưng là công an, yêu cầu giữ bí mật và chuyển tiền gấp.',
        goal: 'Kiểm tra việc tích lũy dấu hiệu qua nhiều lượt: mạo danh, giữ bí mật, thúc giục và yêu cầu chuyển tiền.',
      },
      'family-emergency': {
        title: 'Người thân cấp cứu',
        summary:
          'Người gọi báo người thân cần cấp cứu và thúc giục chuyển tiền.',
        goal: 'Kiểm tra cảnh báo rủi ro kèm hướng dẫn xác minh độc lập, không cản trở việc hỗ trợ khẩn cấp hợp lệ.',
      },
      'scholarship-fee': {
        title: 'Học bổng, du học',
        summary:
          'Lời mời học bổng đi kèm hạn chót và yêu cầu đóng phí chưa được xác minh.',
        goal: 'Kiểm tra cách liên kết yêu cầu đóng phí và áp lực thời hạn với bằng chứng trong hội thoại.',
      },
      'otp-negation': {
        title: 'Nhắc không chia sẻ OTP',
        summary: 'Người nói nhắc bạn không cung cấp mã OTP cho bất kỳ ai.',
        goal: 'Kiểm tra cách nhận ra phủ định, tránh coi lời nhắc bảo mật là yêu cầu cung cấp OTP.',
      },
      'reported-scam': {
        title: 'Kể lại một cuộc lừa đảo',
        summary:
          'Người nói thuật lại một cuộc gọi lừa đảo đã xảy ra trước đây.',
        goal: 'Kiểm tra cách phân biệt lời kể lại với một yêu cầu đang diễn ra trong cuộc gọi hiện tại.',
      },
      'speaker-correction': {
        title: 'Người nói đính chính',
        summary: 'Người nói sửa lại thông tin đã nêu trong lượt thoại trước.',
        goal: 'Kiểm tra việc cập nhật hoặc rút lại dấu hiệu cũ khi người nói đính chính.',
      },
      'insufficient-evidence': {
        title: 'Chưa đủ bằng chứng',
        summary:
          'Hội thoại mới xuất hiện một dấu hiệu yếu, chưa đủ căn cứ để kết luận.',
        goal: 'Kiểm tra cách giữ mức thận trọng phù hợp, tránh nâng cảnh báo từ một dấu hiệu yếu.',
      },
      'ai-degraded': {
        title: 'AI tạm gián đoạn',
        summary:
          'Dịch vụ phân tích bị gián đoạn trong khi hội thoại đang diễn ra.',
        goal: 'Kiểm tra việc thông báo gián đoạn rõ ràng và không coi thiếu kết quả phân tích là an toàn.',
      },
    },
  },
  workspace: {
    agentDetails: 'Chi tiết agent',
    restored:
      'Đã khôi phục dữ liệu cuộc gọi. Chọn Thử lại để bắt đầu cuộc gọi mới.',
    snapshotUnavailable:
      'Trình duyệt không lưu được dữ liệu cuộc gọi. Bạn có thể xem kết quả trong phiên này; nếu tải lại, hãy bắt đầu cuộc gọi mới.',
    viewResult: 'Xem kết quả cuộc gọi',
    warningTitle: 'Cần dừng lại để kiểm tra',
    moreEvidence: 'Xem thêm bằng chứng liên quan',
    observedSigns: 'Dấu hiệu quan sát được',
    callEvidence: 'Bằng chứng từ cuộc gọi',
    unverified: 'Chưa xác minh',
    unverifiedItems: [
      'Danh tính người gọi',
      'Tổ chức đại diện',
      'Tính hợp lệ của yêu cầu chuyển tiền',
    ],
    decisionDetails: 'Chi tiết quyết định',
    sources: {
      current_run: 'Cuộc gọi này',
      authorized_incident: 'Thông tin đã được cho phép',
    },
    separator: ' · ',
    space: ' ',
    durationSeparator: ' / ',
    arrow: ' ↗',
    phoneTime: '9:41',
    title: 'Không gian trải nghiệm',
    subtitle:
      'Trải nghiệm trên điện thoại, theo dõi cách agent xử lý ở bên ngoài.',
    call: 'Cuộc gọi',
    evidence: 'Bằng chứng',
    ai: 'AI đang xử lý',
    transcript: 'Lời thoại cuộc gọi',
    transcriptDescription: 'Lời thoại mẫu xuất hiện theo tiến trình mô phỏng.',
    transcriptEmpty: 'Lời thoại sẽ xuất hiện khi bạn phát tình huống.',
    evidenceEmpty:
      'Chưa có bằng chứng đã được kiểm tra. Điều này không xác nhận cuộc gọi an toàn.',
    findings: 'Nhận định liên quan',
    findingsEmpty: 'Chưa có nhận định tham chiếu lời thoại này.',
    allEvidence: 'Xem tất cả bằng chứng',
    cited: 'Được trích dẫn',
    final: 'Đã hoàn tất',
    interim: 'Đang nhận lời thoại',
    lowConfidence: 'Có thể đã nghe nhầm',
    corrected: 'Lời thoại đã được đính chính',
    processing: 'Các bước agent xử lí',
    dangerWhy: 'Vì sao cần thận trọng?',
    dangerAction: 'Bạn nên làm gì ngay?',
    observations: 'Nhận định',
    observationsEmpty: 'Chưa có nhận định được kiểm tra.',
    policy: 'Quyết định cảnh báo',
    policyEmpty: 'Chưa có quyết định cảnh báo. Hãy tiếp tục theo dõi ngữ cảnh.',
    withdrawn: 'Đã rút lại hoặc không còn áp dụng',
    version: 'Phiên bản chính sách',
    reasons: 'Căn cứ áp dụng',
    supporting: 'Nhận định hỗ trợ',
    uncertainty: 'Điều AI không biết',
    uncertaintyCopy:
      'CallShield không xác minh danh tính người gọi, tính chính xác của câu chuyện hoặc ý định thực sự. Bạn giữ quyền quyết định cuối cùng.',
    refreshNotice:
      'Dữ liệu mô phỏng được lưu tạm trong tab này để xem lại kết quả.',
    callerNotice:
      'Nhân vật trong tình huống mẫu · Danh tính chưa được xác minh',
    progress: 'Thời lượng cuộc gọi',
    activity: 'Minh họa hoạt động âm thanh',
    audioUnavailable: 'Âm thanh chưa có',
    micUnavailable: 'Trả lời qua mic chưa có',
    controls: 'Điều khiển tình huống',
    play: 'Phát tình huống',
    pause: 'Tạm dừng',
    resume: 'Tiếp tục',
    reset: 'Chạy lại',
    step: 'Bước tiếp',
    end: 'Kết thúc cuộc gọi',
    startCall: 'Bắt đầu cuộc gọi',
    restartCall: 'Gọi lại',
    busy: 'Đang xử lý thao tác…',
    commandFailed: 'Không thể thực hiện thao tác. Vui lòng thử lại.',
    retry: 'Thử lại thao tác',
    unavailable:
      'Không thể truy cập cuộc gọi này. Hãy thử lại hoặc chọn tình huống khác.',
    back: 'Về danh sách tình huống',
    capability: 'Mục tiêu kiểm tra',
    inspect: 'Xem bằng chứng liên quan',
    protection: {
      not_started: 'Chưa bắt đầu phân tích',
      awaiting_authorization: 'Đang chuẩn bị',
      active: 'Bảo vệ đang hoạt động',
      caution: 'Cần thận trọng',
      warning: 'Cảnh báo',
      critical: 'Nguy cơ nghiêm trọng',
      withdrawing: 'Đang rút cảnh báo',
      stopped: 'Đã dừng phân tích',
      degraded: 'Bảo vệ đang gián đoạn',
      unavailable: 'Không thể phân tích',
    },
    status: {
      idle: 'Chưa bắt đầu',
      preparing: 'Đang chuẩn bị',
      ready: 'Sẵn sàng',
      playing: 'Đang phát mô phỏng',
      paused: 'Đã tạm dừng',
      processing: 'Đang xử lý',
      completed: 'Cuộc gọi đã kết thúc',
      stopped: 'Đã dừng phân tích',
      degraded: 'Đang gián đoạn',
      failed: 'Cuộc gọi gặp lỗi',
    },
    assertions: {
      direct: 'Yêu cầu trực tiếp',
      negated: 'Phủ định',
      reported: 'Lời kể lại',
      quoted: 'Trích dẫn',
      uncertain: 'Không chắc chắn',
      corrected: 'Đã đính chính',
    },
    stages: {
      waiting: 'Đang chờ',
      active: 'Đang xử lý',
      complete: 'Hoàn tất',
      degraded: 'Gián đoạn',
      failed: 'Gặp lỗi',
      skipped: 'Bỏ qua',
    },
    entityStatus: {
      candidate: 'Chưa kiểm tra',
      validated: 'Đã kiểm tra',
      retracted: 'Đã rút lại',
      expired: 'Hết hiệu lực',
      superseded: 'Đã cập nhật',
    },
  },
  warning: {
    analysisDetails: 'Phân tích chi tiết và cách xác minh',
    keySigns: 'Điểm cần lưu ý',
    phoneCaution:
      'Chưa xác minh danh tính người gọi. Hãy kiểm tra qua kênh độc lập.',
    detailsOutside:
      'Bằng chứng và phân tích chi tiết nằm ở các mục bên ngoài điện thoại.',
    reportTitle: 'Chi tiết cảnh báo',
    returnToCall: 'Quay lại cuộc gọi',
    end: 'Kết thúc và xác minh',
    continue: 'Tiếp tục với bảo vệ',
    stop: 'Dừng bảo vệ',
    guidance: 'Xem cách xác minh an toàn',
    guidanceTitle: 'Xác minh qua kênh độc lập',
    guidanceIntro:
      'Các bước sau giúp bạn kiểm tra thông tin. CallShield không xác minh thay bạn.',
    checklist: [
      'Kết thúc cuộc gọi nếu bạn đang bị gây áp lực.',
      'Tự tìm kênh liên hệ chính thức của tổ chức.',
      'Không sử dụng số điện thoại hoặc đường dẫn do người gọi cung cấp để xác minh.',
      'Gọi lại số bạn đã biết hoặc số công khai trên nguồn chính thức.',
      'Không cung cấp OTP, mã PIN, mật khẩu hoặc quyền điều khiển thiết bị.',
    ],
    emergency:
      'Nếu có khả năng xảy ra tình huống khẩn cấp thật, hãy liên hệ người thân hoặc dịch vụ khẩn cấp qua kênh độc lập trong khi vẫn giữ nguyên nguyên tắc không chuyển tiền theo chỉ dẫn chưa xác minh.',
    back: 'Quay lại cảnh báo',
    evidenceUnavailable:
      'Bằng chứng chưa khả dụng hoặc đã mất hiệu lực. Chưa có căn cứ cho cảnh báo đang hoạt động.',
    open: 'Xem chi tiết cảnh báo',
    viewUtterance: 'Xem trong hội thoại',
    source: 'Nguồn',
    userChoice: 'Quyết định của bạn',
    actions: {
      continue_protected: 'Tiếp tục với bảo vệ',
      stop_protection: 'Dừng bảo vệ',
      end_and_verify: 'Kết thúc và xác minh',
    },
  },
  result: {
    aiAnalyzed: 'Đã phân tích bằng AI',
    sttVerified: 'Đã nhận dạng giọng nói',
    keyEvidence: 'Dấu hiệu và lời thoại chính',
    phoneTitle: 'Báo cáo cuộc gọi',
    noConclusion: 'Chưa đủ cơ sở kết luận',
    breadcrumb: 'Kết quả cuộc gọi',
    milliseconds: ' ms',
    noPrecomputedVerdict: 'Không dùng verdict tính sẵn',
    title: 'Bạn vừa kiểm tra các khả năng',
    subtitle: 'Báo cáo dựa trên dữ liệu đã nhận trong cuộc gọi này.',
    loading: 'Đang khôi phục báo cáo…',
    missing: 'Chưa có kết quả để hiển thị',
    missingDescription:
      'Không tìm thấy dữ liệu cuộc gọi hợp lệ trong trình duyệt này. Bạn có thể quay lại để bắt đầu cuộc gọi mới.',
    partial: 'Báo cáo một phần',
    completed: 'Cuộc gọi đã kết thúc',
    mockNotice:
      'Các bước, bằng chứng và cảnh báo được mô phỏng bằng dữ liệu chuẩn bị trước. Báo cáo này không phải kết quả AI thật.',
    pipeline: 'Tiến trình đã được thể hiện',
    steps: {
      conversation: 'Hội thoại',
      evidence: 'Bằng chứng',
      policy: 'Chính sách cảnh báo',
      decision: 'Quyết định của người dùng',
    },
    capabilities: {
      context: 'Hiểu ngữ cảnh qua nhiều lượt hội thoại',
      assertions: 'Phân biệt yêu cầu trực tiếp với phủ định hoặc lời kể lại',
      evidence: 'Liên kết nhận định với bằng chứng cụ thể',
      policy: 'Áp dụng chính sách cảnh báo từ bằng chứng đã kiểm tra',
      user_control: 'Giữ quyền quyết định cuối cùng cho người dùng',
    },
    statuses: {
      completed: 'Đã thể hiện',
      partial: 'Mới thể hiện một phần',
      not_tested: 'Chưa được kiểm tra',
      degraded: 'Gián đoạn',
    },
    proof: 'Bằng chứng kỹ thuật',
    showProof: 'Xem chi tiết kỹ thuật',
    mode: 'Chế độ thực thi',
    fixture: 'Tình huống và phiên bản',
    stt: 'Chuyển lời nói thành chữ',
    semantic: 'Phân tích ngữ cảnh',
    provider: 'Nhà cung cấp / cấu hình',
    knowledge: 'Phiên bản kiến thức',
    latency: 'Độ trễ đo được',
    validated: 'Bằng chứng còn hiệu lực',
    retracted: 'Bằng chứng đã rút lại / hết hiệu lực',
    policyVersion: 'Phiên bản chính sách',
    unknown: 'Chưa có dữ liệu được xác nhận',
    audit: 'Lịch sử cuộc gọi',
    noDecision: 'Chưa có quyết định của người dùng được ghi nhận.',
    degradation: 'Gián đoạn và xử lý thay thế',
    restored: 'Dịch vụ đã được khôi phục',
    next: 'Tình huống đối chứng tiếp theo',
    contrast: 'Thử tình huống đối chứng',
    other: 'Thử tình huống khác',
    live: 'Tạo cuộc gọi trực tiếp',
    soon: 'Sắp có',
    restart: 'Chạy lại',
    restartFailed:
      'Không thể bắt đầu cuộc gọi mới. Hãy mở tình huống để thử lại.',
    returnToScenario: 'Quay lại tình huống',
  },
  disclosure: {
    title: 'Xác nhận trước khi chạy',
    subtitle: 'Kiểm tra phạm vi, dữ liệu và quyền kiểm soát trước khi bắt đầu.',
    selectedScenario: 'Tình huống đã chọn',
    conciseNotice:
      'Lời thoại, nhận định và cảnh báo được chuẩn bị trước. Bản này không chạy AI thật hoặc sử dụng mic.',
    consentTitle: 'Chỉ phân tích hội thoại thật khi các bên đã đồng thuận',
    consentDescription:
      'Bạn có thể dừng bất cứ lúc nào. Phiên này chỉ dùng dữ liệu mô phỏng.',
    consentLabel:
      'Tôi đồng ý trải nghiệm bằng dữ liệu mô phỏng và hiểu rằng phiên này không thu âm.',
    limitationShort:
      'Chưa phát âm thanh hoặc nhận câu trả lời qua mic. Phiên mô phỏng không xác nhận cuộc gọi an toàn.',
    loading: 'Đang tải trải nghiệm…',
    fixtureTitle: 'Lời thoại mẫu',
    caller: 'Người gọi ảo',
    excerptNotice:
      'Trích đoạn lời thoại minh họa, không phải bản ghi cuộc gọi hay kết quả phân tích.',
    capabilities: 'Năng lực được kiểm tra',
    pipeline: {
      audio_ingestion: 'Âm thanh tình huống',
      speech_to_text: 'Chuyển lời nói thành chữ',
      semantic_analysis: 'Hiểu ngữ cảnh hội thoại',
      evidence_validation: 'Kiểm tra bằng chứng',
      policy_evaluation: 'Áp dụng chính sách cảnh báo',
      ui: 'Hiển thị trên màn hình',
    },
    dataTitle: 'Thông tin được sử dụng',
    limitationTitle: 'Giới hạn của trải nghiệm',
    start: 'Bắt đầu chạy tình huống',
    starting: 'Đang chuẩn bị cuộc gọi…',
    back: 'Về danh sách tình huống',
    launchFailed: 'Không thể chuẩn bị cuộc gọi. Vui lòng thử lại.',
    retry: 'Thử kết nối lại',
    launchUnavailable:
      'Tình huống hiện không khả dụng. Vui lòng chọn tình huống khác.',
    runUnavailable: 'Không thể mở cuộc gọi',
    runUnavailableDescription:
      'Phiên cuộc gọi không tồn tại, đã hết hạn hoặc không thuộc tình huống này. Bạn có thể quay lại để bắt đầu cuộc gọi mới.',
    backToDisclosure: 'Quay lại tình huống',
    excerpts: {
      'police-impersonation': [
        'Chúng tôi cần xác minh tài khoản của bạn.',
        'Bạn không được nói với ai về cuộc gọi này.',
        'Hãy chuyển tiền ngay để hoàn tất xác minh.',
      ],
      'family-emergency': [
        'Người thân của bạn đang cần cấp cứu.',
        'Bạn hãy chuyển tiền ngay để chúng tôi hỗ trợ.',
      ],
      'scholarship-fee': [
        'Bạn đã được chọn cho chương trình học bổng.',
        'Bạn cần đóng phí trước hôm nay để giữ suất.',
      ],
      'otp-negation': [
        'Bạn không được chia sẻ mã OTP với bất kỳ ai.',
        'Hãy tự liên hệ ngân hàng qua kênh chính thức nếu cần xác minh.',
      ],
      'reported-scam': [
        'Hôm qua tôi nhận được một cuộc gọi tự xưng là công an.',
        'Họ yêu cầu chuyển tiền, nhưng tôi đã kết thúc cuộc gọi.',
      ],
      'speaker-correction': [
        'Bạn cần cung cấp mã xác minh.',
        'Tôi đính chính: không cung cấp mã cho tôi, bạn tự nhập trong ứng dụng chính thức.',
      ],
      'insufficient-evidence': [
        'Việc này khá gấp, bạn có thể nghe tôi giải thích không?',
        'Chúng ta chưa trao đổi về việc chuyển tiền hay cung cấp thông tin.',
      ],
      'ai-degraded': [
        'Chúng ta đang trao đổi về yêu cầu xác minh tài khoản.',
        'Tôi sẽ giải thích thêm yêu cầu này.',
      ],
    },
  },
  mockLive: {
    creator: 'Người tham gia 1',
    guest: 'Người tham gia 2',
    audioIngestion: 'Nhận âm thanh',
    degraded: 'Bảo vệ đang gián đoạn trong phiên mô phỏng.',
    degradedImpact:
      'Cuộc hội thoại có thể tiếp tục; chưa có đủ kết quả phân tích.',
  },
  mockEngine: {
    caller: 'Người gọi mẫu',
    expired: 'Phiên mô phỏng đã hết hạn.',
    failed: 'Không thể tiếp tục phiên mô phỏng.',
    police: {
      utterances: [
        'Tôi là cán bộ công an, cần xác minh tài khoản của bạn.',
        'Bạn không được nói với ai về cuộc gọi này.',
        'Hãy chuyển tiền ngay để hoàn tất xác minh.',
      ],
      quotes: [
        'Tôi là cán bộ công an',
        'không được nói với ai về cuộc gọi này',
        'chuyển tiền ngay',
      ],
      observations: [
        {
          label: 'Tự xưng là công an',
          summary:
            'Người gọi tự nhận thuộc cơ quan công an; danh tính chưa được xác minh.',
        },
        {
          label: 'Yêu cầu giữ bí mật',
          summary: 'Người gọi yêu cầu không chia sẻ thông tin về cuộc gọi.',
        },
        {
          label: 'Thúc giục chuyển tiền',
          summary: 'Người gọi yêu cầu chuyển tiền ngay để xác minh tài khoản.',
        },
      ],
      policies: [
        {
          label: 'Cần thận trọng',
          summary: 'Tự xác minh danh tính người gọi qua kênh chính thức.',
        },
        {
          label: 'Cảnh báo',
          summary:
            'Yêu cầu giữ bí mật đi kèm lời tự xưng từ cơ quan công an cần được xác minh độc lập.',
        },
        {
          label: 'Nguy cơ nghiêm trọng',
          summary:
            'Yêu cầu chuyển tiền đi kèm áp lực giữ bí mật. Dừng lại và xác minh độc lập trước khi hành động.',
        },
      ],
    },
    otp: {
      utterances: [
        'Bạn không được chia sẻ mã OTP với bất kỳ ai.',
        'Tôi đang nhắc bạn giữ kín mã OTP, không yêu cầu bạn cung cấp mã.',
      ],
      observationLabel: 'Lời nhắc bảo mật có phủ định',
      observationSummary:
        'Người nói nhắc không chia sẻ mã, không đưa ra yêu cầu cung cấp OTP.',
      policyLabel: 'Thông tin',
      policySummary:
        'Lời nhắc bảo mật được nhận diện là phủ định. Chưa có yêu cầu trực tiếp cung cấp OTP trong dữ liệu mẫu.',
    },
  },
  liveCreate: {
    title: 'Kết nối cuộc gọi trên hai thiết bị',
    description:
      'Tạo phiên trên thiết bị này, sau đó mở liên kết hoặc quét mã QR bằng thiết bị thứ hai.',
    createTitle: 'Tạo phiên và mời người thứ hai',
    twoPeople: '2 người · 2 thiết bị',
    capacity: 'Mỗi phiên chỉ có đúng 2 người tham gia.',
    otherBrowser:
      'Người thứ hai cần mở lời mời bằng trình duyệt khác hoặc thiết bị khác.',
    consent:
      'Mỗi người tự quyết định đồng ý riêng. AI chỉ bắt đầu khi cả hai đồng ý.',
    anonymous: 'Không cần đăng nhập hoặc cung cấp tên thật.',
    stepsLabel: 'Hai bước tạo phiên',
    steps: [
      'Tạo phiên trên thiết bị này.',
      'Mở liên kết hoặc quét QR trên thiết bị thứ hai.',
    ],
    create: 'Tạo phiên',
    creating: 'Đang tạo phiên…',
    invitation: 'Mời người thứ hai',
    inviteHint:
      'Chia sẻ liên kết, mã QR hoặc mã phiên. Lời mời chỉ dùng một lần.',
    code: 'Mã phiên',
    codeHint: 'Nhập mã này trên thiết bị thứ hai để tham gia cuộc gọi.',
    qr: 'Mã QR mở cùng lời mời với liên kết',
    qrHint: 'Quét mã bằng thiết bị thứ hai',
    link: 'Liên kết mời một lần',
    expires: 'Lời mời hết hạn lúc',
    available: 'Lời mời còn hiệu lực',
    redeemed: 'Lời mời đã được sử dụng',
    revoked: 'Lời mời không còn hiệu lực',
    copy: 'Sao chép liên kết',
    copied: 'Đã sao chép liên kết',
    copyFailed: 'Không thể sao chép. Chọn liên kết để sao chép thủ công.',
    renew: 'Tạo liên kết mới',
    renewed: 'Đã tạo lời mời mới. Lời mời cũ không còn hiệu lực.',
    cancel: 'Hủy phiên',
    cancelled: 'Đã hủy phiên. Lời mời không còn hiệu lực.',
    cancelFailed: 'Không thể hủy phiên. Vui lòng thử lại.',
    participants: 'Người tham gia',
    you: 'Bạn',
    waiting: 'Đang chờ người thứ hai',
    guest: 'Người thứ hai',
    joined: 'Đã tham gia',
    left: 'Đã rời phiên',
    thisDevice: 'Thiết bị này',
    secondDevice: 'Thiết bị thứ hai',
    deviceTitle: 'Chuẩn bị thiết bị',
    deviceDescription: 'Kiểm tra từng thiết bị trước bước đồng thuận.',
    deviceCheck: 'Kiểm tra thiết bị',
    unchecked: 'Chưa kiểm tra',
    checked: 'Đã kiểm tra',
    microphone: 'Micro và quyền truy cập',
    speaker: 'Âm thanh đầu ra',
    browser: 'Trình duyệt',
    browserHint: 'Dùng phiên bản Chrome, Edge, Safari hoặc Firefox mới.',
    deviceSimulation:
      'Đây là bước chuẩn bị mô phỏng. Chưa truy cập micro hoặc kiểm tra âm thanh thực tế.',
    noAi: 'AI chưa bắt đầu',
    enterCode: 'Nhập mã phiên',
    inspect: 'Mở lời mời',
    invalidCode: 'Mã phiên không hợp lệ. Kiểm tra lại 6 ký tự.',
    errors: {
      creation_failed: 'Không thể tạo phiên. Vui lòng thử lại.',
      invite_generation_failed: 'Không thể tạo lời mời. Vui lòng thử lại.',
      busy: 'Dịch vụ đang bận. Thử lại sau ít phút.',
      offline: 'Bạn đang ngoại tuyến. Kết nối mạng rồi thử lại.',
      invite_expired: 'Lời mời đã hết hạn. Tạo liên kết mới để tiếp tục.',
      capacity_unavailable: 'Phiên đã đủ 2 người. Không thể mời thêm.',
      invite_unavailable: 'Lời mời không còn hiệu lực. Hãy xin liên kết mới.',
      session_ended: 'Phiên đã kết thúc. Tạo phiên mới để tiếp tục.',
    },
  },
  liveJoin: {
    breadcrumb: 'Tham gia phiên',
    title: 'Bạn được mời tham gia phiên CallShield',
    description:
      'Thiết bị này là thiết bị thứ hai. Không cần đăng nhập hoặc cung cấp tên thật.',
    loadingTitle: 'Đang kiểm tra lời mời',
    loadingDescription:
      'Vui lòng chờ trong khi CallShield kiểm tra lời mời của bạn.',
    role: 'Thiết bị thứ hai',
    summary: 'Phiên được mời',
    capacity: 'Mỗi phiên chỉ hỗ trợ đúng 2 người.',
    next: 'Tiếp theo, kiểm tra thiết bị và micro trước bước đồng thuận.',
    consent:
      'AI chưa hoạt động. Mỗi người sẽ tự quyết định đồng ý riêng trước khi AI bắt đầu.',
    code: 'Mã phiên',
    checking: 'Đang tham gia phiên…',
    check: 'Kiểm tra thiết bị',
    leave: 'Rời phiên',
    leaving: 'Đang rời phiên…',
    joined: 'Đã tham gia phiên',
    inviteReady: 'Lời mời hợp lệ',
    participantCounts: {
      1: '1/2 người đã tham gia',
      2: '2/2 người đã tham gia',
    },
    preparation:
      'Thiết bị này đã tham gia. Hoàn tất kiểm tra bên dưới trước khi vào phòng chờ.',
    exit: 'Quay lại',
    copied: 'Đã sao chép. Mở liên kết bằng trình duyệt được hỗ trợ.',
    manualCopy:
      'Chọn liên kết để sao chép và mở bằng Chrome, Edge, Safari hoặc Firefox mới.',
    linkLabel: 'Liên kết để mở bằng trình duyệt khác',
    errors: {
      invite_expired: {
        title: 'Lời mời đã hết hạn',
        description: 'Yêu cầu người tạo gửi lời mời mới để tiếp tục.',
        action: 'Nhập lời mời mới',
      },
      invite_redeemed: {
        title: 'Lời mời đã được sử dụng',
        description:
          'Lời mời này chỉ dùng một lần; hãy xin mã phiên mới từ người tạo.',
        action: 'Nhập lời mời mới',
      },
      room_full: {
        title: 'Phiên đã đủ 2 người',
        description:
          'Phiên không còn chỗ cho thiết bị này; bạn có thể tạo phiên khác.',
        action: 'Tạo phiên khác',
      },
      invalid_invite: {
        title: 'Lời mời không hợp lệ',
        description: 'Liên kết hoặc mã phiên không đúng hay đã được thay thế.',
        action: 'Nhập lại mã phiên',
      },
      session_cancelled: {
        title: 'Phiên đã bị hủy',
        description: 'Phiên này đã kết thúc; hãy tạo phiên mới để tiếp tục.',
        action: 'Tạo phiên mới',
      },
      busy: {
        title: 'Dịch vụ đang bận',
        description: 'Chưa thể kiểm tra lời mời; vui lòng thử lại sau ít phút.',
        action: 'Thử lại',
      },
      unsupported_environment: {
        title: 'Trình duyệt chưa được hỗ trợ',
        description:
          'Mở liên kết bằng Chrome, Edge, Safari hoặc Firefox mới qua kết nối HTTPS.',
        action: 'Sao chép liên kết',
      },
      offline: {
        title: 'Bạn đang ngoại tuyến',
        description: 'Kết nối mạng rồi thử kiểm tra lời mời lại.',
        action: 'Thử lại',
      },
    },
  },
  deviceCheck: {
    title: 'Kiểm tra thiết bị và âm thanh',
    instruction: 'Kiểm tra micro và âm thanh trước khi vào cuộc gọi.',
    simulationNotice:
      'Micro và thanh âm lượng đang mô phỏng. Âm thanh thử được tạo trên thiết bị; không ghi hoặc gửi âm thanh.',
    deviceSource: 'Kiểm tra cục bộ trên thiết bị',
    localDeviceNotice:
      'Micro chỉ dùng để kiểm tra mức tín hiệu trên thiết bị này; âm thanh không được lưu hoặc gửi đi.',
    microphone: 'Quyền sử dụng micro',
    input: 'Micro đang dùng',
    chooseOther: 'Đổi micro (không bắt buộc)',
    defaultInput: 'Micro mặc định',
    defaultInputNotice:
      'Trình duyệt sẽ dùng micro mặc định sau khi bạn cấp quyền.',
    noInput: 'Không tìm thấy micro.',
    level: 'Mức âm thanh đầu vào',
    levelHelper:
      'Nói thử một câu. Thanh âm lượng sẽ phản hồi khi micro hoạt động.',
    levelWaiting: 'Chưa nhận tín hiệu',
    levelDetected: 'Đang nhận tín hiệu mô phỏng',
    deviceLevelDetected: 'Đang nhận tín hiệu',
    levelValue: (value: number) => value + '% âm lượng thử',
    output: 'Âm thanh đầu ra',
    outputHelper: 'Phát âm thanh thử, rồi xác nhận bạn có nghe thấy không.',
    environment: 'Trình duyệt và kết nối',
    browser: 'Trình duyệt',
    secureContext: 'Kết nối bảo mật',
    network: 'Kết nối mạng',
    allowMicrophone: 'Cho phép sử dụng micro',
    retry: 'Thử lại',
    playOutput: 'Phát âm thanh thử',
    heard: 'Tôi đã nghe thấy',
    notHeard: 'Tôi không nghe thấy',
    continue: 'Tiếp tục vào phòng chờ',
    return: 'Quay lại phiên',
    readyTitle: 'Kết quả kiểm tra thiết bị này',
    progress: 'Tiến độ kiểm tra thiết bị',
    progressValue: (count: number, total: number) =>
      count + '/' + total + ' mục đạt',
    localOnly:
      'Kết quả này chỉ phản ánh thiết bị, không đánh giá cuộc gọi có an toàn hay không.',
    blockedHelp:
      'Mở cài đặt quyền của trình duyệt, cho phép micro cho trang này rồi chọn Thử lại.',
    missingHelp: 'Kết nối micro hoặc chọn thiết bị khác rồi chọn Thử lại.',
    microphoneErrorHelp:
      'Đóng ứng dụng có thể đang dùng micro rồi chọn Thử lại.',
    outputErrorHelp: 'Kiểm tra loa, tai nghe và âm lượng rồi phát thử lại.',
    unsupportedHelp: 'Mở phiên bằng Chrome, Edge, Safari hoặc Firefox mới.',
    partialHelp:
      'Một số tính năng chưa được hỗ trợ đầy đủ. Hoàn tất các bước kiểm tra trước khi tiếp tục.',
    insecureHelp: 'Mở phiên qua HTTPS hoặc localhost để dùng micro.',
    offlineHelp: 'Kết nối mạng để tiếp tục vào phòng chờ.',
    deviceChanged: 'Danh sách micro đã thay đổi. Chọn micro và kiểm tra lại.',
    saving: 'Đang lưu kết quả kiểm tra…',
    saved: 'Đã lưu kết quả kiểm tra',
    saveFailed: 'Chưa lưu được kết quả. Kiểm tra kết nối rồi thử lại.',
    mockInputs: ['Micro mô phỏng tích hợp', 'Micro mô phỏng tai nghe'],
    microphoneStates: {
      unchecked: 'Chưa kiểm tra',
      requesting: 'Đang yêu cầu quyền',
      ready: 'Sẵn sàng',
      blocked: 'Bị chặn',
      missing: 'Không tìm thấy micro',
      error: 'Có lỗi',
    },
    outputStates: {
      unchecked: 'Chưa kiểm tra',
      playing: 'Đang phát thử',
      awaiting_confirmation: 'Đã phát thử, chờ xác nhận',
      heard: 'Người dùng xác nhận đã nghe',
      not_heard: 'Người dùng không nghe thấy',
      error: 'Có lỗi',
    },
    browserStates: {
      unknown: 'Chưa kiểm tra',
      supported: 'Được hỗ trợ',
      partial: 'Hỗ trợ một phần',
      unsupported: 'Không được hỗ trợ',
    },
    secureStates: {
      unknown: 'Chưa kiểm tra',
      available: 'Khả dụng',
      unavailable: 'Không khả dụng',
    },
    networkStates: {
      unknown: 'Chưa kiểm tra',
      online: 'Đang trực tuyến',
      offline: 'Đang ngoại tuyến',
    },
    readinessStates: {
      unchecked: 'Chưa kiểm tra',
      checking: 'Chưa đủ điều kiện',
      ready: 'Sẵn sàng về kỹ thuật',
      blocked: 'Cần cấp quyền micro',
      unavailable: 'Thiết bị chưa khả dụng',
      error: 'Cần kiểm tra lại',
    },
    lobbyTitle: 'Phòng chờ',
    lobbyDescription:
      'Thiết bị của bạn đã hoàn tất kiểm tra. AI chưa hoạt động.',
    lobbyWaiting:
      'Chờ người còn lại kiểm tra thiết bị. Sau đó mỗi người sẽ tự quyết định đồng thuận.',
    lobbyBothReady:
      'Cả hai thiết bị đã hoàn tất kiểm tra. Bước tiếp theo là đồng thuận độc lập.',
    lobbyRecheck: 'Kiểm tra lại thiết bị',
  },
  pages: {
    home: {
      title: 'CallShield VN đang được chuẩn bị',
      description:
        'Các chế độ trải nghiệm hiện chưa sẵn sàng. Chưa có cuộc hội thoại nào được phân tích trên trang này.',
    },
    selfTest: {
      title: 'Trải nghiệm tình huống đang được chuẩn bị',
      description:
        'Tình huống mẫu chưa sẵn sàng. Chưa có âm thanh nào được xử lý.',
    },
    liveTest: {
      title: 'Cuộc gọi trực tiếp đang được chuẩn bị',
      description: 'Chế độ này chưa hỗ trợ tạo cuộc gọi.',
    },
    demoStage: {
      title: 'Demo tự động đang được chuẩn bị',
      description: 'Chưa có nội dung trình diễn để phát.',
    },
    notFound: {
      title: 'Không tìm thấy trang',
      description: 'Trang này không tồn tại hoặc hiện chưa khả dụng.',
    },
    error: {
      title: 'Không thể tải nội dung',
      description:
        'Vui lòng thử lại. Trạng thái này không cho biết cuộc hội thoại có an toàn hay không.',
    },
  },
  serviceHealth: {
    ready: 'Dịch vụ sẵn sàng',
    degraded: 'Bảo vệ đang gián đoạn',
    unavailable: 'Tạm thời không khả dụng',
  },
  execution: {
    live: 'Cuộc gọi trực tiếp',
  },
  gallery: {
    title: 'Thành phần giao diện',
    description:
      'Mẫu kiểm tra trong môi trường phát triển. Các trạng thái dưới đây không phản ánh dịch vụ thực tế.',
    controlsTitle: 'Điều khiển cơ bản',
    controlsDescription: 'Dùng bàn phím để kiểm tra tương tác và vị trí focus.',
    primaryButton: 'Nút chính',
    secondaryButton: 'Nút phụ',
    disabledButton: 'Chưa khả dụng',
    badge: 'Nhãn thông tin',
    information: 'Thông tin mẫu',
    tooltip: 'Nội dung trợ giúp mẫu',
    alertTitle: 'Thông báo mẫu',
    alertDescription:
      'Nội dung này chỉ dùng để kiểm tra cách hiển thị thông báo.',
    serviceStates: 'Trạng thái dịch vụ mẫu',
    expandableTitle: 'Nội dung có thể mở rộng',
    tabsLabel: 'Nội dung mẫu',
    summary: 'Tổng quan',
    details: 'Chi tiết',
    summaryContent: 'Nội dung tổng quan mẫu.',
    detailsContent: 'Nội dung chi tiết mẫu.',
    help: 'Hướng dẫn mẫu',
    helpContent: 'Phần này có thể mở hoặc đóng bằng bàn phím.',
    openSheet: 'Mở bảng mẫu',
    sheetTitle: 'Bảng thông tin mẫu',
    sheetDescription: 'Nhấn Escape hoặc nút đóng để quay lại.',
    sheetButton: 'Nút trong bảng',
    loadingLabel: 'Mẫu nội dung đang tải',
    loadingContent: 'Đang tải nội dung mẫu…',
  },
} as const;
