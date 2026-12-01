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
]);

export function getScript(scenarioId: string) {
  const script = scripts.get(scenarioId);
  if (!script) throw new Error("Unknown Self-Test script");
  return script;
}
