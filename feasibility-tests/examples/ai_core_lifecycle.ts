import { createAiSession, GeminiCompactExtractorAdapter, loadAndCompileKnowledgeBase } from '../src/ai-core/index.js';
// Server-side wiring only. Never send these objects or the API key to a browser.
export function attachProtection(deliverToProtectedUser: (message: unknown)=>void) {
 const {control,protectedUser}=createAiSession({callId:crypto.randomUUID(),knowledge:loadAndCompileKnowledgeBase('feasibility_seed'),extractor:new GeminiCompactExtractorAdapter({apiKey:process.env.GEMINI_API_KEY??''})});
 const stop=protectedUser.subscribeRisk(event=>deliverToProtectedUser(event));
 // Application verifies identities, consent audit and authenticated track ownership.
 // Call control.grantConsent separately for each authenticated participant.
 // Feed each authorized participant's normalized STT spans to ingestTranscript.
 // Subscribe only the protected user's authenticated private connection.
 return {control,protectedUser,dispose(){stop();control.terminate();}};
}
