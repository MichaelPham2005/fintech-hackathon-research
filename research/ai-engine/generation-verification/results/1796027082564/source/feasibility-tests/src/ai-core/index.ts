export { createAiSession } from './session.js';
export type { SessionControl, ProtectedUserPort, ProtectionStatus, RiskEvent } from './session.js';
export { GeminiCompactExtractorAdapter } from './gemini_adapter.js';
export type { SemanticExtractorAdapter, SemanticExtractionRequest, SemanticExtractionResponse } from './interfaces.js';
export { loadAndCompileKnowledgeBase } from './kb_compiler.js';
export type { CompiledKnowledgeBase } from './kb_compiler.js';
export { redactAndNormalizeVietnamese } from './validator.js';
export type { InferenceSpanInput, PolicyDecision } from './contracts.js';
