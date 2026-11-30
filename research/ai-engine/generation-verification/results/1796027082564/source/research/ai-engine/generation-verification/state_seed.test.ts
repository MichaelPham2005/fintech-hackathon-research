import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {seedValidatedState} from './run.js';
import type {ValidatedFinding} from '../../../feasibility-tests/src/ai-core/contracts.js';
test('seeded state restores version so next extraction cannot collide with old finding IDs',()=>{
 const prior=JSON.parse(fs.readFileSync(new URL('../results/baseline_1796017204233.json',import.meta.url),'utf8'));
 const findings=prior.records.find((r:{stateBefore:ValidatedFinding[]})=>r.stateBefore.length).stateBefore as ValidatedFinding[];
 const manager={findings:[] as ValidatedFinding[],stateVersion:0};seedValidatedState(manager,findings);
 assert.equal(manager.stateVersion,Math.max(...findings.map(f=>f.stateVersion)));
 assert.notEqual(manager.findings,findings);
});
