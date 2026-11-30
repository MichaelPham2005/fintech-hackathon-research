import {ExtractionResultSchema} from '../../../feasibility-tests/src/ai-core/contracts.js';
import {validateExtractionOutput} from '../../../feasibility-tests/src/ai-core/validator.js';

type Params=Parameters<typeof validateExtractionOutput>[0];
export interface ClauseAdaptation {findingIndex:number;evidenceIndex:number;spanId:string;revision:number;originalQuote:string;adaptedQuote:string;reason:string}
const normalize=(text:string)=>text.normalize('NFC').replace(/\s+/gu,' ').trim();
const callback=/^(?:Anh|Chị|Bạn|Em)\s+(?:(?:cứ|có thể)\s+)?(?:tự\s+)?gọi\s+(?:số|tổng đài)\s+trên\s+(?:phiếu|hợp đồng|website|ứng dụng)\s+[^;.!?"“”]+$/iu;
const verifiedCounterPayment=/^(?:khi|sau khi)\s+(?:(?:anh|chị|bạn|em)\s+)?(?:đã\s+)?(?:xác minh|kiểm tra|đối chiếu)\s+(?:xong|được|thành công)\s+(?:thì\s+)?mới\s+(?:thanh toán|trả tiền)(?:\s+tại\s+quầy)?[.!]?$/iu;
/**
 * Research-only candidate for a narrow callback + conditional-payment quote shape.
 * It does not infer entailment, bypass validation, or alter production. All raw
 * quotation text is retained in metadata; unchanged source/negation/attribution
 * guards run on the resulting complete first clause. Unmatched forms stay as-is.
 */
export function validateClauseCandidate(params:Params):{report:ReturnType<typeof validateExtractionOutput>;adaptations:ClauseAdaptation[]}{
 const original=validateExtractionOutput(params),adaptations:ClauseAdaptation[]=[];
 let value:unknown;
 try{value=JSON.parse(params.rawJsonText);}catch{return {report:original,adaptations};}
 const parsed=ExtractionResultSchema.safeParse(value);
 if(!parsed.success)return {report:original,adaptations};
 const extraction=structuredClone(parsed.data),spans=new Map(params.authorizedSpans.map(s=>[s.spanId,s]));
 extraction.findings.forEach((finding,findingIndex)=>{
  if(finding.kind!=='ACTION'||finding.taxonomyId!=='VERIFY_INDEPENDENTLY'||finding.assertion!=='DIRECT'||finding.observationSupport!=='SUPPORTED')return;
  finding.evidence.forEach((evidence,evidenceIndex)=>{
   const source=spans.get(evidence.spanId);if(!source)return;
   const quote=normalize(evidence.quote),text=normalize(source.textRedacted),parts=quote.split(';');
   if(parts.length!==2||!callback.test(parts[0].trim())||!verifiedCounterPayment.test(parts[1].trim()))return;
   // Limit rescue to an explicitly previously held warranty slip. Other source
   // ownership and caller-provided contacts require separate semantic review.
   if(!/trên phiếu bảo hành cũ$/iu.test(parts[0].trim()))return;
   const index=text.indexOf(quote);
   if(index<0||index!==text.lastIndexOf(quote))return;
   const before=text.slice(0,index).trim(),after=text.slice(index+quote.length).trim();
   // Do not clip quoted/reported same-clause framing or unreviewed later speech.
   if((before&&!/[.!?]$/u.test(before))||after)return;
   const adaptedQuote=parts[0].trim();
   adaptations.push({findingIndex,evidenceIndex,spanId:evidence.spanId,revision:source.revision,originalQuote:evidence.quote,adaptedQuote,reason:'Research-only complete independently-sourced callback clause before conditional verified counter payment; original validator rerun.'});
   evidence.quote=adaptedQuote;
  });
 });
 return {report:adaptations.length?validateExtractionOutput({...params,rawJsonText:JSON.stringify(extraction)}):original,adaptations};
}
