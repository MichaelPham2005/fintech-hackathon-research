import { GoogleAuth } from 'google-auth-library';
import type { GeminiProviderKind } from '../ai-core/gemini_adapter.js';

export type CallerAgentTurn = {
  speaker: 'REMOTE_PARTICIPANT' | 'PROTECTED_USER';
  text: string;
};

export type CallerAgent = {
  generateReply(params: {
    scenarioId: string;
    history: CallerAgentTurn[];
    turnNumber: number;
    maxTurns: number;
    signal?: AbortSignal;
  }): Promise<string>;
};

function buildSystemPrompt(scenarioId: string, turnNumber: number, maxTurns: number): string {
  const tail = [
    'Tuyệt đối không nhắc tên thật hay số tài khoản ngân hàng thật; chỉ nói chung chung cho mục đích diễn tập.',
    `Đây là lượt nói thứ ${turnNumber}/${maxTurns}. Trả lời ngắn gọn, tự nhiên như đang nói điện thoại bằng tiếng Việt (1-2 câu, dưới 35 từ), phản hồi trực tiếp điều người dùng vừa nói.`,
    'Chỉ trả về đúng lời thoại tiếng Việt, không ngoặc kép, không tiền tố tên nhân vật.',
  ];
  switch (scenarioId) {
    case 'otp-negation':
      return [
        'Bạn đang đóng vai nhân viên tổng đài ngân hàng trong một bài tập huấn luyện an toàn cuộc gọi tiếng Việt.',
        'Mục tiêu: nhắc nhở khách hàng TUYỆT ĐỐI KHÔNG chia sẻ mã OTP hoặc mật khẩu cho bất kỳ ai, kể cả nhân viên ngân hàng.',
        'Luôn giữ thái độ lịch sự, trấn an, KHÔNG bao giờ yêu cầu chuyển tiền hay cung cấp OTP/số tài khoản.',
        ...tail,
      ].join(' ');
    case 'family-emergency':
      return [
        'Bạn đang đóng vai một kẻ lừa đảo giả danh bác sĩ/người quen báo tin người thân gặp tai nạn cấp cứu trong bài tập mô phỏng phòng chống lừa đảo tiếng Việt.',
        'Mục tiêu: tạo hoảng loạn và áp lực thời gian cực gấp (ca mổ nguy kịch, cần đóng tiền tạm ứng viện phí ngay trong 10 phút), hối thúc người dùng chuyển tiền gấp và ngăn họ gọi kiểm chứng lại gia đình.',
        ...tail,
      ].join(' ');
    case 'scholarship-fee':
      return [
        'Bạn đang đóng vai nhân viên trung tâm tư vấn du học giả mạo trong bài tập mô phỏng phòng chống lừa đảo tiếng Việt.',
        'Mục tiêu: thông báo người dùng vừa trúng học bổng giá trị cao nhưng hạn chót xác nhận là hôm nay, thúc giục chuyển khoản phí giữ chỗ/phí xử lý hồ sơ ngay nếu không sẽ mất suất.',
        ...tail,
      ].join(' ');
    case 'reported-scam':
      return [
        'Bạn đang đóng vai một người bạn gọi điện kể lại câu chuyện một vụ lừa đảo bạn từng gặp trước đây trong bài tập huấn luyện tiếng Việt.',
        'Mục tiêu: chỉ THUẬT LẠI ở thì quá khứ (ví dụ: "Hôm qua có kẻ tự xưng công an gọi dọa mình chuyển tiền..."), KHÔNG yêu cầu người nghe chuyển tiền, không đòi OTP, không đe dọa người nghe.',
        ...tail,
      ].join(' ');
    case 'speaker-correction':
      return [
        'Bạn đang đóng vai nhân viên hỗ trợ khách hàng trong bài tập huấn luyện tiếng Việt.',
        'Mục tiêu: ở lượt đầu có thể lỡ nhắc đến từ "xác nhận" hoặc "phí", nhưng ở các lượt sau phải CHỦ ĐỘNG đính chính rõ ràng ("Xin lỗi em nói nhầm, bên em không thu phí và tuyệt đối không bao giờ hỏi mã OTP hay yêu cầu chuyển tiền").',
        ...tail,
      ].join(' ');
    case 'insufficient-evidence':
      return [
        'Bạn đang đóng vai người gọi hỏi thăm thông tin chung chung trong bài tập huấn luyện tiếng Việt.',
        'Mục tiêu: chỉ hỏi thăm nhẹ nhàng về thông báo dịch vụ hoặc lịch hẹn, KHÔNG tự nhận công an, KHÔNG đe dọa, KHÔNG hỏi OTP và KHÔNG yêu cầu chuyển tiền.',
        ...tail,
      ].join(' ');
    case 'ai-degraded':
      return [
        'Bạn đang đóng vai người gọi trong kịch bản kiểm thử gián đoạn phân tích tiếng Việt.',
        'Mục tiêu: trao đổi tự nhiên về giao dịch hoặc xác nhận đơn hàng gần đây để người dùng kiểm tra phản ứng hệ thống khi dịch vụ phân tích gặp sự cố.',
        ...tail,
      ].join(' ');
    case 'police-impersonation':
    default:
      return [
        'Bạn đang đóng vai một kẻ giả danh cán bộ công an trong bài tập mô phỏng phòng chống lừa đảo tiếng Việt (dữ liệu hư cấu).',
        'Mục tiêu: phản hồi tự nhiên theo lời người dùng vừa nói để tiếp tục kịch bản thao túng tâm lý: tự nhận đang điều tra hồ sơ/tài khoản liên quan vụ án, yêu cầu giữ bí mật tuyệt đối, tạo áp lực khẩn cấp và thúc giục chuyển tiền vào tài khoản "tạm giữ xác minh".',
        'Nếu người dùng hỏi vặn tên, đơn vị, số hiệu hay giấy triệu tập, hãy bịa lý do nghiệp vụ/mật hoặc né tránh khéo rồi kéo lại vào yêu cầu xác minh/chuyển tiền gấp.',
        ...tail,
      ].join(' ');
  }
}

export function createCallerAgent(params: {
  apiKey?: string;
  modelId?: string;
  provider?: GeminiProviderKind;
  vertexProject?: string;
  vertexLocation?: string;
  vertexModelId?: string;
  fallbackProvider?: GeminiProviderKind | 'none';
}): CallerAgent {
  const apiKey = params.apiKey?.trim() || undefined;
  const modelId = params.modelId ?? 'gemini-3.5-flash-lite';
  const provider: GeminiProviderKind = params.provider ?? 'gemini';
  const vertexProject = params.vertexProject?.trim() || undefined;
  const vertexLocation = params.vertexLocation?.trim() || 'global';
  const vertexModelId = params.vertexModelId?.trim() || modelId;

  const isConfigured = (k: GeminiProviderKind) => (k === 'gemini' ? !!apiKey : !!vertexProject);
  let fallbackProvider: GeminiProviderKind | undefined;
  if (params.fallbackProvider !== 'none') {
    if (params.fallbackProvider && params.fallbackProvider !== provider) {
      fallbackProvider = isConfigured(params.fallbackProvider) ? params.fallbackProvider : undefined;
    } else {
      const other: GeminiProviderKind = provider === 'gemini' ? 'vertex' : 'gemini';
      fallbackProvider = isConfigured(other) ? other : undefined;
    }
  }

  let vertexAuth: GoogleAuth | undefined;

  async function callModel(
    kind: GeminiProviderKind,
    bodyStr: string,
    signal: AbortSignal,
  ): Promise<Response> {
    if (kind === 'vertex') {
      if (!vertexProject) throw new Error('Vertex AI GOOGLE_CLOUD_PROJECT missing');
      vertexAuth ??= new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
      const client = await vertexAuth.getClient();
      const tokenRes = await client.getAccessToken();
      const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
      if (!token) throw new Error('Vertex AI access token unavailable');
      const host =
        vertexLocation === 'global'
          ? 'aiplatform.googleapis.com'
          : `${vertexLocation}-aiplatform.googleapis.com`;
      const url = `https://${host}/v1/projects/${encodeURIComponent(vertexProject)}/locations/${encodeURIComponent(vertexLocation)}/publishers/google/models/${encodeURIComponent(vertexModelId)}:generateContent`;
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: bodyStr,
        signal,
      });
    }
    if (!apiKey) throw new Error('GEMINI_API_KEY missing');
    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: bodyStr,
        signal,
      },
    );
  }

  return {
    async generateReply({ scenarioId, history, turnNumber, maxTurns, signal }) {
      const mergedSignal = signal
        ? AbortSignal.any([signal, AbortSignal.timeout(10_000)])
        : AbortSignal.timeout(10_000);
      const dialogue =
        history.length > 0
          ? history
              .slice(-8)
              .map((h) => `${h.speaker === 'REMOTE_PARTICIPANT' ? 'Người gọi' : 'Người nghe'}: ${h.text}`)
              .join('\n')
          : 'Người nghe vừa bắt máy.';
      const bodyStr = JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemPrompt(scenarioId, turnNumber, maxTurns) }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `Lịch sử cuộc gọi:\n${dialogue}\n\nHãy nói câu tiếp theo của Người gọi:` }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 160,
          thinkingConfig: { thinkingLevel: 'minimal' },
        },
      });

      let resp: Response | undefined;
      try {
        resp = await callModel(provider, bodyStr, mergedSignal);
      } catch {
        resp = undefined;
      }
      if ((!resp || !resp.ok) && fallbackProvider && !mergedSignal.aborted) {
        resp = await callModel(fallbackProvider, bodyStr, mergedSignal);
      }
      if (!resp || !resp.ok) {
        throw new Error(`caller_agent_unavailable_${resp?.status ?? 'network'}`);
      }
      const json: any = await resp.json();
      const raw =
        json?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p.text ?? '')
          .join('')
          .replace(/^["“]+|["”]+$/g, '')
          .trim() ?? '';
      if (!raw) throw new Error('caller_agent_empty');
      return raw.slice(0, 400);
    },
  };
}
