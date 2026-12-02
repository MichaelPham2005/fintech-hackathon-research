export const CONVERSATION_DURATION_MS = 3 * 60_000;

export type CallerTurnState =
  'generated' | 'ready' | 'playing' | 'played' | 'observed' | 'cancelled';
export type CallerReply = {
  turnId: string;
  transcriptWatermark: number;
  state: CallerTurnState;
  text: string;
  audioBase64?: string;
  mimeType?: string;
};
export type CallerContext = {
  transcriptWatermark: number;
  protectedUserWatermark: number;
  pendingTranscript: boolean;
};
export type ConversationDeadline = {
  deadlineAt: number;
  serverTime: number;
  durationMs: number;
};
