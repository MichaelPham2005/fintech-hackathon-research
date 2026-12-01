import fs from 'node:fs';
import { createHash } from 'node:crypto';

/** Include both the compatibility imports and the executable application core. */
export function sourceManifest(files: string[]) {
  const dirs = ['src/ai-core', '../backend/src/ai-core'];
  const core = dirs.flatMap(dir => fs.readdirSync(dir).filter(f => f.endsWith('.ts')).map(f => dir + '/' + f));
  return Object.fromEntries([...files, ...core].map(path =>
    [path, createHash('sha256').update(fs.readFileSync(path)).digest('hex')]));
}
