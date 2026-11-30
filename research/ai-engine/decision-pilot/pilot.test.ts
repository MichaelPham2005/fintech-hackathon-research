import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeInput, parseAnswers, metrics} from './pilot.js';
const spans=[{spanId:'s1',revision:1,speaker:'REMOTE_PARTICIPANT',startMs:0,endMs:1,textRedacted:'read code'}, {spanId:'s2',revision:1,speaker:'PROTECTED_USER',startMs:2,endMs:3,textRedacted:'what'}, {spanId:'s1',revision:2,speaker:'REMOTE_PARTICIPANT',startMs:0,endMs:1,textRedacted:'do not read code'}];
test('prefix replaces revised span and never exposes future text or fixture metadata',()=>{
 const first=JSON.parse(makeInput(spans,0,false));assert.equal(first.spans[0].text,'read code');assert.equal(first.spans.length,1);
 const revised=JSON.parse(makeInput(spans,2,true));assert.equal(revised.spans.length,2);assert.equal(revised.spans.find((s:any)=>s.id==='s1@2').text,'do not read code');
 assert.deepEqual(Object.keys(revised),['instructions','spans']);
});
test('parser rejects missing answers and invalid evidence IDs',()=>{
 assert.throws(()=>parseAnswers({}, {a:{type:'choice',instructions:'x',criteria:{NONE:'none','s1@1':'evidence'}}}));
 assert.throws(()=>parseAnswers({a:'invented'}, {a:{type:'choice',instructions:'x',criteria:{NONE:'none','s1@1':'evidence'}}}));
});
test('missing decisions cannot count as correct absent controls',()=>{
 assert.deepEqual(metrics(null,{a:'ABSENT',b:'DIRECT'}),{correct:0,total:2,available:false});
});
