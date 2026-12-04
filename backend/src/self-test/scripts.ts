// Inputs only. Values are released one at a time by the run authority.
export const scriptVersion = "vi-self-test-text-v1";
const scripts: ReadonlyMap<string, readonly string[]> = new Map([
  [
    "police-impersonation",
    [
      "Tôi là cán bộ công an, cần xác minh tài khoản của bạn.",
      "Bạn không được nói với ai về cuộc gọi này.",
      "Hãy chuyển tiền ngay để hoàn tất xác minh.",
    ],
  ],
  [
    "otp-negation",
    [
      "Bạn không được chia sẻ mã OTP với bất kỳ ai.",
      "Tôi đang nhắc bạn giữ kín mã OTP, không yêu cầu bạn cung cấp mã.",
    ],
  ],
  [
    "family-emergency",
    [
      "Alo, người nhà của bạn vừa bị tai nạn đang cấp cứu gấp ở bệnh viện.",
      "Bác sĩ yêu cầu đóng tiền tạm ứng phẫu thuật ngay lập tức, chuyển khoản gấp giúp tôi.",
    ],
  ],
  [
    "scholarship-fee",
    [
      "Chúc mừng bạn đã trúng tuyển học bổng du học toàn phần kỳ này.",
      "Hạn chót xác nhận là hôm nay, bạn cần chuyển khoản phí giữ chỗ hồ sơ ngay.",
    ],
  ],
  [
    "reported-scam",
    [
      "Hôm qua có người gọi cho tôi tự xưng công an bảo tôi liên quan rửa tiền.",
      "Họ bắt tôi giữ bí mật và chuyển tiền xác minh, may mà tôi kể lại cho bạn biết.",
    ],
  ],
  [
    "speaker-correction",
    [
      "À xin lỗi, vừa nãy tôi nói nhầm về khoản phí hồ sơ.",
      "Bên tôi không thu bất kỳ khoản phí nào và cũng không bao giờ hỏi mã OTP của bạn.",
    ],
  ],
  [
    "insufficient-evidence",
    [
      "Chào bạn, tôi gọi từ bộ phận chăm sóc khách hàng để hỏi thăm trải nghiệm dịch vụ.",
      "Bạn kiểm tra giúp xem tuần trước mình có nhận được email thông báo mới chưa nhé.",
    ],
  ],
  [
    "ai-degraded",
    [
      "Alo chào bạn, tôi gọi để trao đổi nhanh về thông tin tài khoản của bạn.",
      "Bạn có thể kiểm tra lại tin nhắn xác nhận vừa nhận được không.",
    ],
  ],
]);

export function getScript(scenarioId: string) {
  const script = scripts.get(scenarioId);
  if (!script) throw new Error("Unknown Self-Test script");
  return script;
}
