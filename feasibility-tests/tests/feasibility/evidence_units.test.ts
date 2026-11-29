import { it, expect } from 'vitest';
import { evidenceUnits, resolveExperimentalEvidenceIds } from '../../src/ai-core/evidence_units.experimental.js';
const sp={spanId:'negation',revision:1,startMs:0,endMs:100,speaker:'REMOTE_PARTICIPANT' as const,textRedacted:'Tuyet doi khong doc ma OTP cho nguoi la.'};
it('keeps governing context, role and revision in stable evidence identity',()=>{
 const a=evidenceUnits([sp]);expect(a[0].id).toBe(evidenceUnits([sp])[0].id);expect(a[0].id).not.toBe(evidenceUnits([{...sp,revision:2}])[0].id);
 const result=resolveExperimentalEvidenceIds({f:[{eu:a[0].id,k:'ACTION',id:'DISCLOSE_SECRET',ac:'RP',as:'NEGATED',sup:'S'}],tr:false},a);
 expect(result.wireValid).toBe(true);expect(JSON.parse(result.canonicalJson!).findings[0].evidence[0].quote).toBe(sp.textRedacted);
});
it('rejects unknown IDs and caller-supplied quote text',()=>{
 const units=evidenceUnits([sp]);
 expect(()=>resolveExperimentalEvidenceIds({f:[{eu:'fabricated'}],tr:false},units)).toThrow();
 expect(()=>resolveExperimentalEvidenceIds({f:[{eu:units[0].id,q:'clipped'}],tr:false},units)).toThrow();
});
