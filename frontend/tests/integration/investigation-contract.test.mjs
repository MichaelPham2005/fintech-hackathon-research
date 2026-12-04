import { expect, test, vi } from 'vitest';
import { SelfTestRunEngine } from '../../../backend/dist/self-test/run.js';
import { loadAndCompileKnowledgeBase } from '../../../backend/dist/ai-core/kb_compiler.js';
import { createCuratedInvestigationTools } from '../../../backend/dist/ai-core/investigation_workflow.js';
import { parseSelfTestEvent } from '@/infrastructure/self-test/event-validation';
import { createSelfTestState, selfTestReducer } from '@/domain/self-test/reducer';
import { selectCurrentRiskLevel } from '@/domain/self-test/selectors';

test('fast warnings cross the real wire while investigation waits, then only the current grounded result survives', async () => {
  const kb = loadAndCompileKnowledgeBase('feasibility_seed');
  for (const record of [...kb.facts.values(), ...kb.routes.values()]) {
    record.presentation.approved = false;
    record.presentation.lifecycleStatus = 'REVIEW_REQUIRED';
    record.lifecycleStatus = 'REVIEW_REQUIRED';
  }
  // Approvals are confined to this in-memory synthetic contract fixture.
  for (const record of [kb.facts.get('K08'), kb.routes.get('D_MOMO')]) {
    record.lifecycleStatus = 'ACTIVE';
    record.presentation = { ...record.presentation, approved: true, lifecycleStatus: 'ACTIVE', sourceSupport: 'SUPPORTED',
      reviewedBy: 'Synthetic fixture', reviewedAt: '2026-12-03' };
  }
  const tools = createCuratedInvestigationTools(kb);
  const held = Promise.withResolvers();
  let state;
  let toolCalls = 0, extractions = 0;
  const events = [];
  const engine = new SelfTestRunEngine({
    id: crypto.randomUUID(), scenarioId: 'police-impersonation', selfTestConsent: true, knowledge: kb,
    emit(event) {
      const parsed = parseSelfTestEvent(JSON.parse(JSON.stringify(event)));
      state = selfTestReducer(state, parsed);
      events.push(parsed);
    },
    investigationTools: tools.map((tool) => ({ ...tool, async execute(query, signal) {
      toolCalls++;
      if (toolCalls === 1) await held.promise;
      expect(query.organizationIds).toEqual(['MOMO']);
      expect(query.scenarioIds).toEqual(['UNKNOWN']);
      return tool.execute(query, signal);
    } })),
    extractor: { adapterId: 'offline', promptVersion: 'offline', async extract(request) {
      extractions++;
      const span = request.recentSpans.at(-1);
      return { ok: true, wireValid: true, providerLatencyMs: 1, retractedTargets: [],
        canonicalExtractionJson: JSON.stringify({ findings: [
          { kind: 'CLAIM', taxonomyId: 'SERVICE_PROVIDER_CLAIM', actor: 'REMOTE_PARTICIPANT', assertion: 'DIRECT', observationSupport: 'SUPPORTED', evidence: [{ spanId: span.spanId, quote: 'Tôi là nhân viên MoMo.' }] },
          { kind: 'ACTION', taxonomyId: 'DISCLOSE_SECRET', actor: 'REMOTE_PARTICIPANT', assertion: 'DIRECT', observationSupport: 'SUPPORTED', evidence: [{ spanId: span.spanId, quote: 'Đọc mã OTP cho tôi.' }] },
        ], scenarioHypotheses: [], uncertainties: [], truncated: false }) };
    } },
  });
  state = createSelfTestState(engine.snapshot());
  try {
    engine.recordAgentCallerTurn('Tôi là nhân viên MoMo. Đọc mã OTP cho tôi.', 'audible-1');
    await vi.waitFor(() => expect(toolCalls).toBe(1));
    expect(selectCurrentRiskLevel(state.run)).toBe('critical');
    expect(state.run.investigations.at(-1).status).toBe('running');
    expect(events.findIndex((event) => event.type === 'policy.issued')).toBeLessThan(
      events.findIndex((event) => event.type === 'investigation.updated'));
    engine.recordAgentCallerTurn('Tôi là nhân viên MoMo. Đọc mã OTP cho tôi.', 'audible-2');
    await vi.waitFor(() => expect(state.run.policyDecisions).toHaveLength(2));
    expect(toolCalls).toBe(1);
    expect(selectCurrentRiskLevel(state.run)).toBe('critical');
    held.resolve();
    await vi.waitFor(() => expect(state.run.investigations.at(-1).status).toBe('complete'));
    const result = state.run.investigations.at(-1);
    expect(result.toolCalls).toHaveLength(2);
    expect(result.synthesisCount).toBe(1);
    expect(result.explanation.points[0].cardId).toBe('K08');
    expect(result.knowledge.verificationRoutes[0].id).toBe('D_MOMO');
    expect(state.run.investigations[0].status).toBe('obsolete');
    expect(state.run.investigations[0].explanation).toBeUndefined();
    expect(extractions).toBe(2);
    expect(toolCalls).toBe(3);
    expect(state.run.evidence.every((item) => item.source === 'current_run')).toBe(true);
    engine.stop();
    expect(state.run.investigations).toEqual([]);
    expect(state.run.policyDecisions).toEqual([]);
  } finally {
    held.resolve();
    engine.stop();
  }
});
