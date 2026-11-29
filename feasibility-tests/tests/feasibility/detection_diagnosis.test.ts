import { it, expect } from 'vitest';
import { runLocalDiagnosis } from '../../benchmarks/diagnostics/run_detection_diagnosis.js';
it('isolates policy/validator/reducer from provider failures with gold reference evidence',()=>{
 const report=runLocalDiagnosis();
 const critical=report.oracles.filter(o=>o.expected==='CRITICAL');
 expect(critical).toHaveLength(16);
 for(const o of critical){expect(o.EXP_A.severity,o.caseId).toBe('CRITICAL');expect(o.EXP_B.severity,o.caseId).toBe('CRITICAL');expect(o.EXP_B.rejected,o.caseId).toEqual([]);}
 const order=['INFO','CAUTION','WARNING','CRITICAL'];
 for(const o of report.oracles){expect(order.indexOf(o.EXP_B.severity!),o.caseId).toBeLessThanOrEqual(order.indexOf(o.maxAllowed));}
 expect(report.failedCriticalCheckpoints.filter((r:any)=>r.categories.includes('LLM_TIMEOUT'))).toHaveLength(2);
 expect(report.e2e.every((r:any)=>r.categories.includes('UNKNOWN_INSUFFICIENT_EVIDENCE'))).toBe(true);
});
