import { expect, test, vi } from 'vitest';
import { parseSelfTestEvent } from '@/infrastructure/self-test/event-validation';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import { isPolicySupported } from '@/domain/shared/analysis-selectors';
import { SelfTestRunEngine } from '../../../backend/dist/self-test/run.js';
import { loadAndCompileKnowledgeBase } from '../../../backend/dist/ai-core/kb_compiler.js';

test('the UI accepts a new backend decision, its supporting quote, then the purged owner snapshot', async () => {
  let state;
  const engine = new SelfTestRunEngine({
    id: crypto.randomUUID(),
    scenarioId: 'police-impersonation',
    selfTestConsent: true,
    knowledge: loadAndCompileKnowledgeBase(),
    emit(event) {
      const wire = parseSelfTestEvent(JSON.parse(JSON.stringify(event)));
      state = selfTestReducer(state, wire);
      expect(state.stateVersion).toBe(wire.stateVersion);
    },
    extractor: {
      adapterId: 'contract-test',
      promptVersion: 'test',
      async extract(request) {
        const span = request.recentSpans.at(-1);
        // Fixed synthetic provider response for this consumer test. The full
        // production validator, reducer and risk policy compute the result.
        const [kind, taxonomyId] = span.textRedacted.includes('cán bộ')
          ? ['CLAIM', 'AUTHORITY_CLAIM']
          : span.textRedacted.includes('với ai')
            ? ['TACTIC', 'ISOLATION']
            : ['ACTION', 'TRANSFER'];
        return {
          ok: true,
          wireValid: true,
          providerLatencyMs: 1,
          retractedTargets: [],
          canonicalExtractionJson: JSON.stringify({
            truncated: false,
            uncertainties: [],
            scenarioHypotheses: [],
            findings: [
              {
                kind,
                taxonomyId,
                actor: 'REMOTE_PARTICIPANT',
                assertion: 'DIRECT',
                observationSupport: 'SUPPORTED',
                evidence: [{ spanId: span.spanId, quote: span.textRedacted }],
              },
            ],
          }),
        };
      },
    },
  });
  state = createSelfTestState(engine.snapshot());
  for (let count = 1; count <= 3; count++) {
    engine.command({ type: 'advance', commandId: crypto.randomUUID() });
    await vi.waitFor(() =>
      expect(state.run.policyDecisions.length).toBe(count),
    );
  }
  const latest = state.run.policyDecisions.at(-1);
  expect(latest.level).toBe('critical');
  expect(isPolicySupported(state.run, latest)).toBe(true);
  expect(state.run.evidence.map((e) => e.quote)).toContain(
    'Bạn không được nói với ai về cuộc gọi này.',
  );
  expect(state.run.protectionState).toBe('critical');
  engine.stop();
  expect(state.run.transcript).toHaveLength(0);
  expect(state.run.policyDecisions).toHaveLength(0);
  expect(state.run.protectionState).toBe('stopped');
});
