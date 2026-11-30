/** Experimental only: whole-span evidence units preserve all governing context.
 * Selection identifies provenance, not semantic entailment. Not the default prompt. */
import { createHash } from 'node:crypto';
import { InferenceSpanInput } from './contracts.js';
import { parseAndExpandCompactWireV2_1 } from './extractor_v2_1_compact.js';
export function evidenceUnits(spans: InferenceSpanInput[]) {
 return spans.map(span=>({id:'eu_'+createHash('sha256').update(JSON.stringify(span)).digest('hex').slice(0,24),span:structuredClone(span)}));
}
export function resolveExperimentalEvidenceIds(raw:unknown,units:ReturnType<typeof evidenceUnits>) {
 if(!raw||typeof raw!=='object')throw new Error('Invalid experimental output');
 const obj=raw as {f?:unknown;tr?:unknown};
 if(!Array.isArray(obj.f)||typeof obj.tr!=='boolean'||Object.keys(obj).some(k=>!['f','tr'].includes(k)))throw new Error('Invalid experimental output');
 const f=obj.f.map((finding:unknown)=>{
  if(!finding||typeof finding!=='object')throw new Error('Invalid finding');
  const record=finding as Record<string,unknown>;const {eu,...rest}=record;
  if('q' in rest||'sp' in rest)throw new Error('Client-supplied evidence text forbidden');
  const unit=units.find(u=>u.id===eu);if(!unit)throw new Error('Unknown or stale evidence unit');
  return {...rest,sp:unit.span.spanId,q:unit.span.textRedacted};
 });
 return parseAndExpandCompactWireV2_1(JSON.stringify({f,tr:obj.tr}));
}
