import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'),pkg=path.join(root,'feasibility-tests');
const require=createRequire(path.join(pkg,'package.json'));
if(!process.env.CALLSHIELD_ENV_FILE)throw Error('Set CALLSHIELD_ENV_FILE to the existing local ignored .env path; never copy keys into research');
require('dotenv').config({path:process.env.CALLSHIELD_ENV_FILE,override:true});
for(const args of [['node_modules/vitest/vitest.mjs','run','--reporter=dot'],['node_modules/typescript/bin/tsc','--noEmit'],['--import','tsx','--test','../research/ai-engine/scripts/research.test.ts'],['node_modules/typescript/bin/tsc','--noEmit','-p','../research/ai-engine/tsconfig.json']]){
 const result=spawnSync(process.execPath,args,{cwd:pkg,env:process.env,stdio:'inherit'});if(result.status)process.exit(result.status);
}
