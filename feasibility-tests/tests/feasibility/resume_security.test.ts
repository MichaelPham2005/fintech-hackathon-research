import { describe, it, expect, vi } from 'vitest';
import { StatefulHybridSessionCoordinator } from '../../benchmarks/ai_core/deadline_scheduler.js';
import { loadAndCompileKnowledgeBase } from '../../benchmarks/common/kb_compiler.js';
import { parseAndExpandCompactWireV2_1 } from '../../prompts/feasibility/extractor_v2_1_compact.js';

describe('resume security regressions', () => {
  it('rejects taxonomy-kind mismatches before canonical conversion', () => {
    expect(parseAndExpandCompactWireV2_1(JSON.stringify({f:[{k:'CLAIM',id:'TRANSFER',ac:'RP',as:'DIRECT',sup:'S',sp:'s',q:'transfer now'}],tr:false})).wireValid).toBe(false);
  });
  it('does not buffer or transmit speech after revocation', async () => {
    const extract = vi.fn();
    const coordinator = new StatefulHybridSessionCoordinator({callId:'test', kb:loadAndCompileKnowledgeBase('feasibility_seed'), extractor:{adapterId:'test',promptVersion:'test',extract}});
    coordinator.revokeConsent();
    await expect(coordinator.ingestSpan({spanId:'s',speaker:'REMOTE_PARTICIPANT',startMs:0,endMs:1,revision:1,textRedacted:'hello'})).rejects.toThrow('Consent');
    expect(extract).not.toHaveBeenCalled();
    expect(coordinator.allAuthorizedSpans.size).toBe(0);
  });
});

it('settles queued work on revocation', async () => {
  const extract = vi.fn();
  const c = new StatefulHybridSessionCoordinator({callId:'queued',kb:loadAndCompileKnowledgeBase('feasibility_seed'),extractor:{adapterId:'test',promptVersion:'test',extract},config:{coalesceWindowMs:1000}});
  c.grantConsent('PROTECTED_USER'); c.grantConsent('REMOTE_PARTICIPANT');
  const result = c.ingestSpan({spanId:'s',speaker:'REMOTE_PARTICIPANT',startMs:0,endMs:1,revision:1,textRedacted:'hello'});
  const rejection = expect(result).rejects.toThrow('Consent');
  c.revokeConsent();
  await rejection;
  expect(extract).not.toHaveBeenCalled();
});
