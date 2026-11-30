import { beforeEach, describe, expect, it } from 'vitest';
import {
  selectCapabilityReport,
  selectDegradationHistory,
  selectIsPartialReport,
  selectReportPipeline,
} from '@/domain/self-test/report';
import { selfTestReducer } from '@/domain/self-test/reducer';
import { BrowserRunSnapshotRepository } from '@/infrastructure/self-test/run-snapshots';
import { scenarioState, decide } from './self-test-fixture';
import { selectActivePolicy } from '@/domain/self-test/selectors';

beforeEach(() => sessionStorage.clear());
describe('capability proof', () => {
  it('does not count ready stages or visible controls as successful capabilities', async () => {
    const state = await scenarioState('police-impersonation', -1);
    expect(
      selectCapabilityReport(state.run).every(
        (item) => item.status === 'not_tested',
      ),
    ).toBe(true);
  });
  it('reports completed stages while leaving untested assertion contrast and user decisions incomplete', async () => {
    const state = await scenarioState('police-impersonation', Infinity);
    const results = Object.fromEntries(
      selectCapabilityReport(state.run).map((item) => [item.id, item.status]),
    );
    expect(results).toEqual({
      context: 'completed',
      assertions: 'partial',
      evidence: 'completed',
      policy: 'completed',
      user_control: 'not_tested',
    });
    expect(selectIsPartialReport(state.run)).toBe(false);
    expect(selectReportPipeline(state.run).at(-1)?.status).toBe('not_tested');
  });
  it('reports early ending as partial and counts only a recorded user decision', async () => {
    const state = decide(
      await scenarioState('police-impersonation', 32000),
      'end_and_verify',
    );
    expect(selectIsPartialReport(state.run)).toBe(true);
    expect(
      selectCapabilityReport(state.run).find((item) => item.id === 'policy')
        ?.status,
    ).toBe('partial');
    expect(
      selectCapabilityReport(state.run).find(
        (item) => item.id === 'user_control',
      )?.status,
    ).toBe('completed');
  });
  it('does not turn OTP negation into proof that all assertion types were tested', async () => {
    const state = await scenarioState('otp-negation', Infinity);
    expect(state.run.policyDecisions.map((item) => item.level)).toEqual([
      'info',
    ]);
    expect(
      selectCapabilityReport(state.run).find((item) => item.id === 'assertions')
        ?.status,
    ).toBe('partial');
  });
  it('does not mark a degraded or failed stage completed despite existing evidence', async () => {
    const state = await scenarioState('police-impersonation', Infinity);
    for (const status of ['degraded', 'failed'] as const) {
      const run = {
        ...state.run,
        stages: state.run.stages.map((item) =>
          item.id === 'policy_evaluation' ? { ...item, status } : item,
        ),
      };
      expect(
        selectCapabilityReport(run).find((item) => item.id === 'policy')
          ?.status,
      ).toBe('degraded');
      expect(selectIsPartialReport(run)).toBe(true);
    }
  });
  it('preserves degradation proof after recovery and keeps withdrawn decisions out of active policy', async () => {
    let state = await scenarioState('police-impersonation', 77000);
    const metadata = {
      runId: state.run.id,
      epoch: 0,
      at: '2026-11-30T00:02:00Z',
      stateVersion: 100,
    };
    state = selfTestReducer(state, {
      ...metadata,
      type: 'service.degraded',
      degradation: {
        code: 'TIMEOUT',
        messageVi: 'Gián đoạn',
        affectedStages: ['semantic_analysis'],
        userImpactVi: 'Không có đánh giá mới',
        canRetry: true,
      },
    });
    state = selfTestReducer(state, {
      ...metadata,
      stateVersion: 101,
      type: 'service.restored',
    });
    expect(state.run.degradation).toBeUndefined();
    expect(selectDegradationHistory(state.run)).toHaveLength(1);
    expect(selectDegradationHistory(state.run)[0].restoredAt).toBe(metadata.at);
    state = selfTestReducer(state, {
      ...metadata,
      stateVersion: 102,
      type: 'evidence.retracted',
      evidenceId: state.run.evidence[0].id,
    });
    expect(selectActivePolicy(state.run)).toBeUndefined();
    expect(state.run.policyDecisions).toHaveLength(3);
    expect(
      selectCapabilityReport(state.run).find((item) => item.id === 'policy')
        ?.status,
    ).toBe('partial');
  });
  it('records distinct continue, stop-protection and end states and cannot resurrect protection from a snapshot', async () => {
    const before = await scenarioState('police-impersonation', 32000);
    const continued = decide(before, 'continue_protected', 'choice');
    expect(continued.run.status).toBe('playing');
    expect(continued.run.protectionState).toBe('warning');
    const duplicate = decide(continued, 'continue_protected', 'choice');
    expect(duplicate).toBe(continued);
    const stopped = decide(before, 'stop_protection');
    expect(stopped.run.status).toBe('playing');
    expect(stopped.run.protectionState).toBe('stopped');
    expect(stopped.run.endedAt).toBeUndefined();
    expect(selectActivePolicy(stopped.run)).toBeUndefined();
    const snapshot = selfTestReducer(stopped, {
      type: 'run.snapshot',
      run: before.run,
      runId: before.run.id,
      epoch: 0,
      at: '2026-11-30T00:03:00Z',
      stateVersion: 100,
    });
    expect(snapshot.run.protectionStoppedAt).toBe(
      stopped.run.protectionStoppedAt,
    );
    expect(selectActivePolicy(snapshot.run)).toBeUndefined();
    const ended = decide(before, 'end_and_verify');
    expect(ended.run.status).toBe('stopped');
    expect(ended.run.endedAt).toBeDefined();
  });
});
describe('browser mock snapshots', () => {
  it('round-trips proof and user decisions, rejects cross-scenario access, and expires', async () => {
    let now = Date.parse('2026-11-30T00:05:00Z');
    const repository = new BrowserRunSnapshotRepository(
      sessionStorage,
      () => now,
    );
    const state = decide(
      await scenarioState('police-impersonation', 32000),
      'end_and_verify',
    );
    expect(repository.save(state)).toBe(true);
    const loaded = repository.load(state.run.id, state.run.scenarioId)!;
    expect(loaded.run).toEqual(state.run);
    expect(selectIsPartialReport(loaded.run)).toBe(true);
    expect(repository.load(state.run.id, 'otp-negation')).toBeNull();
    now += 30 * 60 * 1000;
    expect(repository.load(state.run.id, state.run.scenarioId)).toBeNull();
  });
  it('rejects corrupt payloads and does not store real conversation modes in the browser', async () => {
    const state = await scenarioState();
    const repository = new BrowserRunSnapshotRepository(sessionStorage);
    expect(
      repository.save({
        ...state,
        run: { ...state.run, mode: 'live_pipeline' },
      }),
    ).toBe(false);
    sessionStorage.setItem(
      'callshield:self-test:v1:' + state.run.id,
      '{broken',
    );
    expect(repository.load(state.run.id, state.run.scenarioId)).toBeNull();
  });
  it('handles unavailable storage without pretending that persistence succeeded', async () => {
    const state = await scenarioState();
    const storage = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('Blocked');
      },
      removeItem: () => undefined,
      key: () => null,
      length: 0,
      clear: () => undefined,
    } as Storage;
    const repository = new BrowserRunSnapshotRepository(storage);
    expect(repository.save(state)).toBe(false);
    expect(repository.load(state.run.id, state.run.scenarioId)).toBeNull();
  });
});
