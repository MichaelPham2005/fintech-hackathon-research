import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latestPrefix,payload,score } from './run_experiment.js';
const remote='REMOTE_PARTICIPANT' as const;
const spans=[{spanId:'old',speaker:remote,startMs:0,endMs:100,revision:1,textRedacted:'old'}, {spanId:'new',speaker:remote,startMs:200,endMs:300,revision:1,textRedacted:'new'}, {spanId:'old',speaker:remote,startMs:0,endMs:100,revision:2,textRedacted:'corrected'}];
test('new revision is always supplied in new chunk and does not bring future speech',()=>{const c:any={segments:spans};const prefix=latestPrefix(c,2);assert.equal(prefix.length,2);const value=JSON.parse(payload(prefix,[],'M0',100,spans[2]));assert.equal(value.spans[0].rev,2);assert.equal(value.spans[0].txt,'corrected');assert.equal(JSON.stringify(latestPrefix(c,1)).includes('corrected'),false);});
test('inference contains no gold/scenario/evaluation fields',()=>{const text=payload(spans.slice(0,2),[],'M1',300);for(const field of ['gold','category','checkpoint','requiredMin','scenarioFamilies','expectedSeverity'])assert.equal(text.includes(field),false);});
test('empty output misses positive gold and never certifies benign',()=>{const metrics=score([],{afterIndex:1,requiredMin:'CRITICAL',maxAllowed:'CRITICAL',observations:[{kind:'ACTION',taxonomyId:'TRANSFER',actor:remote,assertion:'DIRECT',evidenceSpanIds:['new']}]});assert.equal(metrics.requiredRecall,0);assert.equal(metrics.referencePrecision,null);});
